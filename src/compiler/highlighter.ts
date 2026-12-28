import { Diagnostic, DiagnosticSeverity, FileLanguage } from './types';

export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'type'
  | 'string'
  | 'number'
  | 'comment'
  | 'annotation'
  | 'func'
  | 'tag'
  | 'attr'
  | 'punct';

export interface RenderSpan {
  start: number;
  end: number;
  text: string;
  tokenKind: TokenKind;
  diagnostic: Diagnostic | null;
}

const KT_KEYWORDS = new Set([
  'package', 'import', 'class', 'object', 'interface', 'data', 'sealed', 'enum',
  'open', 'abstract', 'final', 'override', 'private', 'public', 'protected',
  'internal', 'fun', 'val', 'var', 'const', 'lateinit', 'return', 'if', 'else',
  'when', 'for', 'while', 'do', 'in', 'is', 'as', 'this', 'super', 'null',
  'true', 'false', 'try', 'catch', 'finally', 'throw', 'break', 'continue',
  'companion', 'init', 'suspend', 'inline',
]);

const JAVA_KEYWORDS = new Set([
  'package', 'import', 'public', 'private', 'protected', 'class', 'interface',
  'extends', 'implements', 'static', 'final', 'abstract', 'void', 'return',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break',
  'continue', 'new', 'this', 'super', 'null', 'true', 'false', 'try', 'catch',
  'finally', 'throw', 'throws', 'int', 'long', 'double', 'float', 'boolean',
  'char', 'byte', 'short',
]);

const GRADLE_KEYWORDS = new Set([
  'plugins', 'id', 'android', 'defaultConfig', 'buildFeatures', 'dependencies',
  'implementation', 'testImplementation', 'androidTestImplementation', 'true', 'false',
  'namespace', 'compileSdk', 'applicationId', 'minSdk', 'targetSdk', 'versionCode',
  'versionName', 'viewBinding',
]);

function severityRank(s: DiagnosticSeverity): number {
  if (s === 'error') return 3;
  if (s === 'warning') return 2;
  return 1;
}

/**
 * Produces exact, non-overlapping syntax token kinds for every character index in `content`.
 */
export function tokenizeCode(
  content: string,
  language: FileLanguage
): TokenKind[] {
  const kinds: TokenKind[] = new Array(content.length).fill('plain');
  const len = content.length;

  const paint = (start: number, end: number, kind: TokenKind) => {
    const s = Math.max(0, start);
    const e = Math.min(len, end);
    for (let k = s; k < e; k++) kinds[k] = kind;
  };

  if (language === 'xml') {
    let i = 0;
    while (i < len) {
      if (content.startsWith('<!--', i)) {
        const end = content.indexOf('-->', i + 4);
        const stop = end === -1 ? len : end + 3;
        paint(i, stop, 'comment');
        i = stop;
        continue;
      }
      if (content.startsWith('<?', i)) {
        const end = content.indexOf('?>', i + 2);
        const stop = end === -1 ? len : end + 2;
        paint(i, stop, 'comment');
        i = stop;
        continue;
      }
      if (content[i] === '<') {
        const isClose = content[i + 1] === '/';
        paint(i, i + (isClose ? 2 : 1), 'punct');
        let j = i + (isClose ? 2 : 1);
        const tagStart = j;
        while (j < len && /[A-Za-z0-9_.:-]/.test(content[j])) j++;
        paint(tagStart, j, 'tag');
        while (j < len && content[j] !== '>') {
          if (content[j] === '/' && content[j + 1] === '>') {
            paint(j, j + 2, 'punct');
            j += 2;
            break;
          }
          if (content[j] === '"' || content[j] === "'") {
            const quote = content[j];
            const strStart = j;
            j++;
            while (j < len && content[j] !== quote) j++;
            if (j < len) j++;
            paint(strStart, j, 'string');
            continue;
          }
          if (/[A-Za-z_:]/.test(content[j])) {
            const attrStart = j;
            while (j < len && /[A-Za-z0-9_.:-]/.test(content[j])) j++;
            paint(attrStart, j, 'attr');
            continue;
          }
          if (content[j] === '=') {
            paint(j, j + 1, 'punct');
          }
          j++;
        }
        if (j < len && content[j] === '>') {
          paint(j, j + 1, 'punct');
          j++;
        }
        i = j;
        continue;
      }
      i++;
    }
    return kinds;
  }

  // Kotlin / Java / Gradle
  const keywords =
    language === 'java'
      ? JAVA_KEYWORDS
      : language === 'gradle'
        ? GRADLE_KEYWORDS
        : KT_KEYWORDS;

  let i = 0;
  while (i < len) {
    const ch = content[i];
    const next = content[i + 1];

    // Line comment
    if (ch === '/' && next === '/') {
      const start = i;
      while (i < len && content[i] !== '\n') i++;
      paint(start, i, 'comment');
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      const start = i;
      i += 2;
      while (i < len && !(content[i] === '*' && content[i + 1] === '/')) i++;
      i = Math.min(len, i + 2);
      paint(start, i, 'comment');
      continue;
    }
    // Double-quoted string
    if (ch === '"') {
      const start = i;
      i++;
      while (i < len) {
        if (content[i] === '\\') {
          i += 2;
          continue;
        }
        if (content[i] === '"') {
          i++;
          break;
        }
        if (content[i] === '\n') break;
        i++;
      }
      paint(start, i, 'string');
      continue;
    }
    // Char literal
    if (ch === "'") {
      const start = i;
      i++;
      while (i < len && content[i] !== "'" && content[i] !== '\n') {
        if (content[i] === '\\') i++;
        i++;
      }
      if (i < len && content[i] === "'") i++;
      paint(start, i, 'string');
      continue;
    }
    // Annotation @Override / @Composable
    if (ch === '@' && /[A-Za-z_]/.test(next ?? '')) {
      const start = i;
      i++;
      while (i < len && /[A-Za-z0-9_]/.test(content[i])) i++;
      paint(start, i, 'annotation');
      continue;
    }
    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z_]/.test(content[i - 1]))) {
      const start = i;
      while (i < len && /[0-9._fFLxX]/.test(content[i])) i++;
      paint(start, i, 'number');
      continue;
    }
    // Identifiers / keywords / types / functions
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < len && /[A-Za-z0-9_]/.test(content[i])) i++;
      const word = content.slice(start, i);
      if (keywords.has(word)) {
        paint(start, i, 'keyword');
      } else if (/^[A-Z][A-Za-z0-9_]*$/.test(word)) {
        paint(start, i, 'type');
      } else {
        // Look ahead for '(' to highlight function call / declaration
        let k = i;
        while (k < len && content[k] === ' ') k++;
        if (content[k] === '(') {
          paint(start, i, 'func');
        }
      }
      continue;
    }
    i++;
  }

  return kinds;
}

/**
 * Splits a single line of text into contiguous spans combining syntax tokens
 * and the highest-severity diagnostic overlapping each character.
 */
export function buildLineSpans(
  fullContent: string,
  lineStartOffset: number,
  lineText: string,
  allTokenKinds: TokenKind[],
  lineDiagnostics: Diagnostic[]
): RenderSpan[] {
  const len = lineText.length;
  if (len === 0) return [];

  // Map each char in the line to highest-severity diagnostic overlapping it
  const charDiags: (Diagnostic | null)[] = new Array(len).fill(null);
  for (const d of lineDiagnostics) {
    const relStart = Math.max(0, d.startOffset - lineStartOffset);
    const relEnd = Math.min(len, Math.max(relStart + 1, d.endOffset - lineStartOffset));
    for (let k = relStart; k < relEnd; k++) {
      const existing = charDiags[k];
      if (!existing || severityRank(d.severity) > severityRank(existing.severity)) {
        charDiags[k] = d;
      }
    }
  }

  const spans: RenderSpan[] = [];
  let start = 0;
  while (start < len) {
    const kind = allTokenKinds[lineStartOffset + start] ?? 'plain';
    const diag = charDiags[start];
    let end = start + 1;
    while (
      end < len &&
      (allTokenKinds[lineStartOffset + end] ?? 'plain') === kind &&
      charDiags[end]?.id === diag?.id
    ) {
      end++;
    }
    spans.push({
      start: lineStartOffset + start,
      end: lineStartOffset + end,
      text: lineText.slice(start, end),
      tokenKind: kind,
      diagnostic: diag,
    });
    start = end;
  }

  return spans;
}

export function tokenClassName(kind: TokenKind): string {
  switch (kind) {
    case 'keyword':
      return 'text-[var(--syn-keyword)]';
    case 'type':
      return 'text-[var(--syn-type)]';
    case 'string':
      return 'text-[var(--syn-string)]';
    case 'number':
      return 'text-[var(--syn-number)]';
    case 'comment':
      return 'text-[var(--syn-comment)] italic';
    case 'annotation':
      return 'text-[var(--syn-annotation)]';
    case 'func':
      return 'text-[var(--syn-func)]';
    case 'tag':
      return 'text-[var(--syn-tag)]';
    case 'attr':
      return 'text-[var(--syn-attr)]';
    case 'punct':
      return 'text-[var(--syn-punct)]';
    default:
      return 'text-[var(--text-primary)]';
  }
}
