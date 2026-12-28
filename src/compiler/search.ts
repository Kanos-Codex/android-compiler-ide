import { ProjectFile } from './types';

export interface TextMatch {
  start: number;
  end: number;
  line: number; // 1-indexed
  column: number; // 1-indexed
  lineText: string;
}

export interface ProjectSearchGroup {
  filePath: string;
  matches: TextMatch[];
}

export interface SearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSearchRegex(query: string, options: SearchOptions = {}): RegExp | null {
  if (!query) return null;
  const escaped = escapeRegExp(query);
  const pattern = options.wholeWord ? `\\b${escaped}\\b` : escaped;
  const flags = options.caseSensitive ? 'g' : 'gi';
  try {
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
}

export function findMatchesInText(
  content: string,
  query: string,
  options: SearchOptions = {},
  maxMatches = 500
): TextMatch[] {
  const regex = buildSearchRegex(query, options);
  if (!regex) return [];

  const lineStarts: number[] = [0];
  for (let i = 0; i < content.length; i++) {
    if (content.charCodeAt(i) === 10) lineStarts.push(i + 1);
  }

  const lines = content.split('\n');
  const matches: TextMatch[] = [];
  let lineIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = regex.exec(content)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (end === start) {
      regex.lastIndex += 1;
      continue;
    }

    while (lineIdx + 1 < lineStarts.length && lineStarts[lineIdx + 1] <= start) {
      lineIdx++;
    }

    matches.push({
      start,
      end,
      line: lineIdx + 1,
      column: start - lineStarts[lineIdx] + 1,
      lineText: lines[lineIdx] ?? '',
    });

    if (matches.length >= maxMatches) break;
  }

  return matches;
}

export function searchProject(
  files: ProjectFile[],
  query: string,
  options: SearchOptions = {}
): ProjectSearchGroup[] {
  const trimmed = query;
  if (!trimmed) return [];

  const groups: ProjectSearchGroup[] = [];
  for (const file of files) {
    const matches = findMatchesInText(file.content, trimmed, options, 100);
    if (matches.length > 0) {
      groups.push({ filePath: file.path, matches });
    }
  }
  return groups;
}

export function replaceAllInText(
  content: string,
  query: string,
  replacement: string,
  options: SearchOptions = {}
): { content: string; count: number } {
  const regex = buildSearchRegex(query, options);
  if (!regex) return { content, count: 0 };

  let count = 0;
  const next = content.replace(regex, () => {
    count++;
    return replacement;
  });
  return { content: next, count };
}

export function replaceSingleMatch(
  content: string,
  match: Pick<TextMatch, 'start' | 'end'>,
  replacement: string
): string {
  if (match.start < 0 || match.end < match.start || match.end > content.length) {
    return content;
  }
  return content.slice(0, match.start) + replacement + content.slice(match.end);
}
