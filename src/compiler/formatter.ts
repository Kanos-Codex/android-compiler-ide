import { FileLanguage } from './types';

function indentUnit(size = 4): string {
  return ' '.repeat(size);
}

/**
 * Formats Kotlin, Java, or Gradle Kotlin DSL source code using brace-aware
 * indentation while preserving string literals, comments, and blank lines.
 */
function formatBraceLanguage(source: string): string {
  const normalized = source.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const out: string[] = [];
  let depth = 0;
  let inBlockComment = false;
  let prevBlank = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.length === 0) {
      if (!prevBlank && out.length > 0) {
        out.push('');
        prevBlank = true;
      }
      continue;
    }
    prevBlank = false;

    // Lines inside multi-line block comments stay gently aligned with current depth
    if (inBlockComment) {
      const prefix = indentUnit().repeat(depth);
      out.push(trimmed.startsWith('*') ? `${prefix} ${trimmed}` : `${prefix}${trimmed}`);
      if (trimmed.includes('*/')) {
        inBlockComment = false;
      }
      continue;
    }

    // Dedent immediately when a line begins with closing brace(s) or paren(s)
    const leadingClosers = trimmed.match(/^[}\]]+/)?.[0].length ?? 0;
    const lineDepth = Math.max(0, depth - leadingClosers);
    out.push(`${indentUnit().repeat(lineDepth)}${trimmed}`);

    // Scan code outside strings/comments to compute net brace delta
    let inString: '"' | "'" | null = null;
    let inLineComment = false;
    let openCount = 0;
    let closeCount = 0;

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      const next = trimmed[i + 1];

      if (inLineComment) break;

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }

      if (inString) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inString) {
          inString = null;
        }
        continue;
      }

      if (ch === '/' && next === '/') {
        inLineComment = true;
        break;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inString = ch;
        continue;
      }
      if (ch === '{') openCount++;
      else if (ch === '}') closeCount++;
    }

    // Apply net brace change (leading closers already reduced lineDepth above)
    depth = Math.max(0, depth + openCount - closeCount);
  }

  // Strip trailing blank lines and finish with a single newline
  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop();
  }
  return out.length > 0 ? `${out.join('\n')}\n` : '';
}

/**
 * Formats Android XML files with consistent 4-space indentation for nested
 * elements and aligned multi-line attributes.
 */
function formatXml(source: string): string {
  const normalized = source.replace(/\r\n?/g, '\n');
  // Insert line breaks between adjacent tags like `><` when pasted minified
  const expanded = normalized.replace(/>\s*</g, '>\n<');
  const lines = expanded.split('\n');
  const out: string[] = [];
  let depth = 0;
  let insideOpenTag = false;
  let prevBlank = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) {
      if (!prevBlank && out.length > 0 && !insideOpenTag) {
        out.push('');
        prevBlank = true;
      }
      continue;
    }
    prevBlank = false;

    if (trimmed.startsWith('<?') || trimmed.startsWith('<!')) {
      out.push(`${indentUnit().repeat(depth)}${trimmed}`);
      continue;
    }

    if (trimmed.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      insideOpenTag = false;
      out.push(`${indentUnit().repeat(depth)}${trimmed}`);
      continue;
    }

    if (insideOpenTag) {
      out.push(`${indentUnit().repeat(depth + 1)}${trimmed}`);
      if (trimmed.endsWith('/>')) {
        insideOpenTag = false;
      } else if (trimmed.endsWith('>')) {
        insideOpenTag = false;
        depth += 1;
      }
      continue;
    }

    // Starting a new XML tag or text node
    out.push(`${indentUnit().repeat(depth)}${trimmed}`);
    if (trimmed.startsWith('<')) {
      const selfClosing = trimmed.endsWith('/>');
      const closesOnSameLine = /^<[A-Za-z0-9_.:-]+[^>]*>.*<\/[A-Za-z0-9_.:-]+>$/.test(trimmed);
      const closesTag = trimmed.endsWith('>');

      if (selfClosing || closesOnSameLine) {
        insideOpenTag = false;
      } else if (closesTag) {
        depth += 1;
        insideOpenTag = false;
      } else {
        // Multi-line opening tag (attributes continue on following lines)
        insideOpenTag = true;
      }
    }
  }

  while (out.length > 0 && out[out.length - 1] === '') {
    out.pop();
  }
  return out.length > 0 ? `${out.join('\n')}\n` : '';
}

export function formatCode(source: string, language: FileLanguage): string {
  if (!source.trim()) return source;
  if (language === 'xml') {
    return formatXml(source);
  }
  return formatBraceLanguage(source);
}
