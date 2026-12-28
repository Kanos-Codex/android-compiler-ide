import {
  Diagnostic,
  DiagnosticSeverity,
  ProjectFile,
  QuickFix,
  ResourceIndex,
  SymbolOutlineItem,
} from './types';

// Known Android / Kotlin / Java classes with their canonical import path
const ANDROID_CLASS_IMPORTS: Record<string, string> = {
  Bundle: 'android.os.Bundle',
  Intent: 'android.content.Intent',
  Context: 'android.content.Context',
  Log: 'android.util.Log',
  View: 'android.view.View',
  ViewGroup: 'android.view.ViewGroup',
  LayoutInflater: 'android.view.LayoutInflater',
  Button: 'android.widget.Button',
  TextView: 'android.widget.TextView',
  EditText: 'android.widget.EditText',
  ImageView: 'android.widget.ImageView',
  Toast: 'android.widget.Toast',
  LinearLayout: 'android.widget.LinearLayout',
  FrameLayout: 'android.widget.FrameLayout',
  ScrollView: 'android.widget.ScrollView',
  CheckBox: 'android.widget.CheckBox',
  Switch: 'android.widget.Switch',
  ProgressBar: 'android.widget.ProgressBar',
  AppCompatActivity: 'androidx.appcompat.app.AppCompatActivity',
  Fragment: 'androidx.fragment.app.Fragment',
  BottomNavigationView: 'com.google.android.material.bottomnavigation.BottomNavigationView',
  RecyclerView: 'androidx.recyclerview.widget.RecyclerView',
  Handler: 'android.os.Handler',
  Looper: 'android.os.Looper',
  Color: 'android.graphics.Color',
  Uri: 'android.net.Uri',
};

const KOTLIN_KEYWORDS = new Set([
  'package', 'import', 'class', 'object', 'interface', 'data', 'sealed', 'enum',
  'open', 'abstract', 'final', 'override', 'private', 'public', 'protected',
  'internal', 'fun', 'val', 'var', 'const', 'lateinit', 'return', 'if', 'else',
  'when', 'for', 'while', 'do', 'in', 'is', 'as', 'this', 'super', 'null',
  'true', 'false', 'try', 'catch', 'finally', 'throw', 'break', 'continue',
  'by', 'companion', 'init', 'constructor', 'out', 'where', 'suspend', 'inline',
  'it', 'view', 'item', 'savedInstanceState', 'R',
]);

const JAVA_KEYWORDS = new Set([
  'package', 'import', 'public', 'private', 'protected', 'class', 'interface',
  'extends', 'implements', 'static', 'final', 'abstract', 'void', 'return',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break',
  'continue', 'new', 'this', 'super', 'null', 'true', 'false', 'try', 'catch',
  'finally', 'throw', 'throws', 'int', 'long', 'double', 'float', 'boolean',
  'char', 'byte', 'short', 'Override', 'Nullable', 'NonNull', 'R', 'String',
  'Object', 'System', 'Integer', 'Double', 'Boolean', 'Long', 'Float', 'List',
  'ArrayList', 'Map', 'HashMap', 'Set', 'HashSet', 'Math', 'view', 'item',
]);

const KOTLIN_STDLIB_SYMBOLS = new Set([
  'String', 'Int', 'Long', 'Double', 'Float', 'Boolean', 'Char', 'Byte', 'Short',
  'Any', 'Unit', 'Nothing', 'List', 'MutableList', 'Set', 'MutableSet', 'Map',
  'MutableMap', 'Array', 'listOf', 'mutableListOf', 'mapOf', 'mutableMapOf',
  'setOf', 'arrayOf', 'println', 'print', 'require', 'check', 'error', 'let',
  'also', 'apply', 'run', 'with', 'toString', 'equals', 'hashCode', 'length',
  'size', 'isEmpty', 'isNotEmpty', 'findViewById', 'setContentView', 'getString',
  'startActivity', 'finish', 'intent', 'getIntent', 'onCreate', 'onResume',
  'onStart', 'onPause', 'onStop', 'onDestroy', 'onCreateView', 'setOnClickListener',
  'setOnItemSelectedListener', 'makeText', 'show', 'LENGTH_SHORT', 'LENGTH_LONG',
  'putExtra', 'getStringExtra', 'inflate', 'd', 'i', 'w', 'e', 'v', 'text',
  'itemId', 'getItemId', 'java', 'class', 'System', 'Math', 'Pair', 'Triple',
  'to', 'until', 'downTo', 'step', 'rangeTo', 'filter', 'map', 'forEach', 'find',
  'any', 'all', 'none', 'count', 'sum', 'first', 'last', 'get', 'set', 'add',
  'remove', 'clear', 'contains', 'format', 'trim', 'lowercase', 'uppercase',
  'replace', 'split', 'joinToString', 'toInt', 'toDouble', 'toString', 'toFloat',
  'toIntOrNull', 'toDoubleOrNull', 'Build', 'VERSION', 'SDK_INT', 'Exception',
  'IllegalArgumentException', 'IllegalStateException', 'RuntimeException',
  'StringBuilder', 'Runnable', 'Thread', 'Deprecated', 'Suppress', 'SuppressLint',
  'id', 'layout', 'string', 'color', 'menu', 'dimen', 'drawable',
]);

const XML_VIEW_TAGS = new Set([
  'LinearLayout', 'RelativeLayout', 'FrameLayout', 'ScrollView', 'HorizontalScrollView',
  'ConstraintLayout', 'androidx.constraintlayout.widget.ConstraintLayout',
  'CoordinatorLayout', 'androidx.coordinatorlayout.widget.CoordinatorLayout',
  'TextView', 'Button', 'ImageButton', 'EditText', 'ImageView', 'CheckBox',
  'RadioButton', 'RadioGroup', 'Switch', 'ToggleButton', 'ProgressBar',
  'SeekBar', 'RatingBar', 'View', 'Space', 'RecyclerView',
  'androidx.recyclerview.widget.RecyclerView',
  'CardView', 'androidx.cardview.widget.CardView',
  'MaterialCardView', 'com.google.android.material.card.MaterialCardView',
  'BottomNavigationView', 'com.google.android.material.bottomnavigation.BottomNavigationView',
  'FloatingActionButton', 'com.google.android.material.floatingactionbutton.FloatingActionButton',
  'Toolbar', 'androidx.appcompat.widget.Toolbar',
  'MaterialToolbar', 'com.google.android.material.appbar.MaterialToolbar',
  'FragmentContainerView', 'androidx.fragment.app.FragmentContainerView',
  'AppBarLayout', 'com.google.android.material.appbar.AppBarLayout',
]);

const LIFECYCLE_METHODS = new Set([
  'onCreate', 'onStart', 'onResume', 'onPause', 'onStop', 'onDestroy', 'onCreateView',
]);

function offsetToLineCol(content: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, content.length));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < clamped; i++) {
    if (content.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

function makeDiag(
  filePath: string,
  content: string,
  startOffset: number,
  endOffset: number,
  severity: DiagnosticSeverity,
  code: string,
  message: string,
  detail: string,
  quickFixes: QuickFix[] = []
): Diagnostic {
  const safeStart = Math.max(0, Math.min(startOffset, content.length));
  const safeEnd = Math.max(safeStart + 1, Math.min(endOffset, Math.max(content.length, 1)));
  const start = offsetToLineCol(content, safeStart);
  const end = offsetToLineCol(content, Math.min(safeEnd, content.length));
  return {
    id: `${filePath}:${code}:${safeStart}:${safeEnd}`,
    filePath,
    severity,
    code,
    message,
    detail,
    line: start.line,
    column: start.column,
    endLine: end.line,
    endColumn: Math.max(end.column, start.column + 1),
    startOffset: safeStart,
    endOffset: Math.min(safeEnd, content.length),
    quickFixes,
  };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function findClosestMatch(target: string, candidates: Iterable<string>): string | null {
  let best: string | null = null;
  let bestDist = 3;
  const lower = target.toLowerCase();
  for (const c of candidates) {
    if (c === target || Math.abs(c.length - target.length) > 3) continue;
    const dist = levenshtein(lower, c.toLowerCase());
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

/**
 * Strip comments and string literals while keeping exact character offsets/newlines intact.
 */
function blankCommentsAndStrings(code: string, keepStrings = false): string {
  const out = code.split('');
  let i = 0;
  const len = code.length;
  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];
    // Line comment
    if (ch === '/' && next === '/') {
      while (i < len && code[i] !== '\n') {
        out[i] = ' ';
        i++;
      }
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      out[i] = ' ';
      out[i + 1] = ' ';
      i += 2;
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] !== '\n') out[i] = ' ';
        i++;
      }
      if (i < len) {
        out[i] = ' ';
        if (i + 1 < len) out[i + 1] = ' ';
        i += 2;
      }
      continue;
    }
    // String literal
    if (ch === '"') {
      if (!keepStrings) out[i] = ' ';
      i++;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          if (!keepStrings) {
            out[i] = ' ';
            if (code[i + 1] !== '\n') out[i + 1] = ' ';
          }
          i += 2;
          continue;
        }
        if (code[i] === '"') {
          if (!keepStrings) out[i] = ' ';
          i++;
          break;
        }
        if (code[i] === '\n') break;
        if (!keepStrings) out[i] = ' ';
        i++;
      }
      continue;
    }
    // Char literal
    if (ch === "'") {
      if (!keepStrings) out[i] = ' ';
      i++;
      while (i < len && code[i] !== "'" && code[i] !== '\n') {
        if (!keepStrings) out[i] = ' ';
        if (code[i] === '\\' && i + 1 < len) {
          i++;
          if (!keepStrings && i < len && code[i] !== '\n') out[i] = ' ';
        }
        i++;
      }
      if (i < len && code[i] === "'") {
        if (!keepStrings) out[i] = ' ';
        i++;
      }
      continue;
    }
    i++;
  }
  return out.join('');
}

export function buildResourceIndex(files: ProjectFile[]): ResourceIndex {
  const index: ResourceIndex = {
    ids: new Map(),
    strings: new Map(),
    colors: new Map(),
    dimens: new Map(),
    layouts: new Map(),
    menus: new Map(),
    drawables: new Set(),
    activities: new Map(),
    fragments: new Map(),
    packageName: 'com.example.app',
  };

  // Detect package from build.gradle.kts first
  for (const file of files) {
    if (file.language === 'gradle') {
      const ns = file.content.match(/namespace\s*=\s*"([^"]+)"/);
      if (ns) index.packageName = ns[1];
    }
  }

  for (const file of files) {
    const p = file.path.replace(/\\/g, '/');

    // Layouts
    const layoutMatch = p.match(/\/res\/layout\/([a-z0-9_]+)\.xml$/i);
    if (layoutMatch) {
      index.layouts.set(layoutMatch[1], { filePath: p });
    }

    // Menus
    const menuMatch = p.match(/\/res\/menu\/([a-z0-9_]+)\.xml$/i);
    if (menuMatch) {
      index.menus.set(menuMatch[1], { filePath: p });
    }

    // Drawables
    const drawableMatch = p.match(/\/res\/drawable[^/]*\/([a-z0-9_]+)\.(xml|png|jpg|webp)$/i);
    if (drawableMatch) {
      index.drawables.add(drawableMatch[1]);
    }

    // XML resources
    if (file.language === 'xml') {
      // Collect @+id/name
      const idRe = /android:id\s*=\s*"@\+?id\/([a-zA-Z0-9_]+)"/g;
      let m: RegExpExecArray | null;
      while ((m = idRe.exec(file.content))) {
        const name = m[1];
        const line = offsetToLineCol(file.content, m.index).line;
        const existing = index.ids.get(name) ?? [];
        existing.push({ filePath: p, line });
        index.ids.set(name, existing);
      }

      if (p.includes('/res/values/')) {
        const strRe = /<string\s+[^>]*name\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/string>/g;
        while ((m = strRe.exec(file.content))) {
          index.strings.set(m[1], {
            value: m[2].trim(),
            filePath: p,
            line: offsetToLineCol(file.content, m.index).line,
          });
        }
        const colRe = /<color\s+[^>]*name\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/color>/g;
        while ((m = colRe.exec(file.content))) {
          index.colors.set(m[1], {
            value: m[2].trim(),
            filePath: p,
            line: offsetToLineCol(file.content, m.index).line,
          });
        }
        const dimRe = /<dimen\s+[^>]*name\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/dimen>/g;
        while ((m = dimRe.exec(file.content))) {
          index.dimens.set(m[1], {
            value: m[2].trim(),
            filePath: p,
            line: offsetToLineCol(file.content, m.index).line,
          });
        }
      }
    }

    // Activities / Fragments from Kotlin/Java
    if (file.language === 'kotlin' || file.language === 'java') {
      const pkgMatch = file.content.match(/^\s*package\s+([a-zA-Z0-9_.]+)/m);
      const filePkg = pkgMatch ? pkgMatch[1] : index.packageName;
      const clsRe =
        /\bclass\s+([A-Z][a-zA-Z0-9_]*)\s*(?::\s*([^{]+)|extends\s+([^{]+))?/g;
      let m: RegExpExecArray | null;
      while ((m = clsRe.exec(file.content))) {
        const className = m[1];
        const supers = (m[2] ?? m[3] ?? '').trim();
        if (/Activity\b/.test(supers) || className.endsWith('Activity')) {
          index.activities.set(className, {
            filePath: p,
            className,
            fullName: `${filePkg}.${className}`,
          });
        }
        if (/Fragment\b/.test(supers) || className.endsWith('Fragment')) {
          index.fragments.set(className, {
            filePath: p,
            className,
            fullName: `${filePkg}.${className}`,
          });
        }
      }
    }
  }

  return index;
}

function collectProjectClasses(files: ProjectFile[]): Set<string> {
  const classes = new Set<string>();
  for (const f of files) {
    if (f.language === 'kotlin' || f.language === 'java') {
      const re = /\b(?:class|object|interface|enum\s+class)\s+([A-Z][a-zA-Z0-9_]*)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(f.content))) {
        classes.add(m[1]);
      }
    }
  }
  return classes;
}

function checkBalancedDelimiters(file: ProjectFile, masked: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const stack: { ch: string; idx: number }[] = [];
  const pairs: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
  const closeToOpen: Record<string, string> = { '}': '{', ')': '(', ']': '[' };

  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (pairs[ch]) {
      stack.push({ ch, idx: i });
    } else if (closeToOpen[ch]) {
      const top = stack[stack.length - 1];
      if (!top) {
        diagnostics.push(
          makeDiag(
            file.path,
            file.content,
            i,
            i + 1,
            'error',
            'UNMATCHED_DELIMITER',
            `Unexpected '${ch}'`,
            `There is no matching opening '${closeToOpen[ch]}' before this '${ch}'.`,
            [
              {
                label: `Remove '${ch}'`,
                edits: [{ start: i, end: i + 1, replacement: '' }],
              },
            ]
          )
        );
      } else if (top.ch !== closeToOpen[ch]) {
        diagnostics.push(
          makeDiag(
            file.path,
            file.content,
            i,
            i + 1,
            'error',
            'MISMATCHED_DELIMITER',
            `Expected '${pairs[top.ch]}' but found '${ch}'`,
            `The opening '${top.ch}' on line ${offsetToLineCol(file.content, top.idx).line} is closed with '${ch}'.`,
            [
              {
                label: `Replace with '${pairs[top.ch]}'`,
                edits: [{ start: i, end: i + 1, replacement: pairs[top.ch] }],
              },
            ]
          )
        );
        stack.pop();
      } else {
        stack.pop();
      }
    }
  }

  for (const unclosed of stack) {
    const expected = pairs[unclosed.ch];
    diagnostics.push(
      makeDiag(
        file.path,
        file.content,
        unclosed.idx,
        unclosed.idx + 1,
        'error',
        'UNCLOSED_DELIMITER',
        `Unclosed '${unclosed.ch}'`,
        `Missing closing '${expected}' for '${unclosed.ch}' opened on line ${offsetToLineCol(file.content, unclosed.idx).line}.`,
        [
          {
            label: `Insert '${expected}' at end of file`,
            edits: [{ start: file.content.length, end: file.content.length, replacement: `\n${expected}` }],
          },
        ]
      )
    );
  }

  return diagnostics;
}

function findImportInsertOffset(content: string): number {
  const pkgMatch = content.match(/^\s*package\s+[^\n]+\n?/m);
  if (!pkgMatch || pkgMatch.index === undefined) return 0;
  const afterPkg = pkgMatch.index + pkgMatch[0].length;
  const rest = content.slice(afterPkg);
  const imports = [...rest.matchAll(/^[ \t]*import\s+[^\n]+\n?/gm)];
  if (imports.length > 0) {
    const last = imports[imports.length - 1];
    return afterPkg + (last.index ?? 0) + last[0].length;
  }
  return afterPkg;
}

function makeStringResourceQuickFix(
  resIndex: ResourceIndex,
  name: string,
  allFiles: ProjectFile[]
): QuickFix[] {
  const stringsFile = allFiles.find((f) => f.path.endsWith('res/values/strings.xml'));
  if (!stringsFile) return [];
  const closingIdx = stringsFile.content.lastIndexOf('</resources>');
  if (closingIdx === -1) return [];
  const prettyLabel = name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return [
    {
      label: `Add <string name="${name}"> to strings.xml`,
      description: `Defines ${name} in ${stringsFile.path.split('/').pop()}`,
      edits: [
        {
          targetPath: stringsFile.path,
          start: closingIdx,
          end: closingIdx,
          replacement: `    <string name="${name}">${prettyLabel}</string>\n`,
        },
      ],
    },
  ];
}

function checkResourceRefsInCode(
  file: ProjectFile,
  masked: string,
  resIndex: ResourceIndex,
  allFiles: ProjectFile[]
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const rRefRe = /\bR\.(id|layout|string|color|menu|dimen)\.([a-zA-Z0-9_]+)/g;
  let m: RegExpExecArray | null;
  while ((m = rRefRe.exec(masked))) {
    const kind = m[1];
    const name = m[2];
    const nameStart = m.index + m[0].indexOf(name);
    const nameEnd = nameStart + name.length;

    let exists = true;
    let pool: Iterable<string> = [];
    if (kind === 'id') {
      exists = resIndex.ids.has(name);
      pool = resIndex.ids.keys();
    } else if (kind === 'layout') {
      exists = resIndex.layouts.has(name);
      pool = resIndex.layouts.keys();
    } else if (kind === 'string') {
      exists = resIndex.strings.has(name);
      pool = resIndex.strings.keys();
    } else if (kind === 'color') {
      exists = resIndex.colors.has(name);
      pool = resIndex.colors.keys();
    } else if (kind === 'menu') {
      exists = resIndex.menus.has(name);
      pool = resIndex.menus.keys();
    } else if (kind === 'dimen') {
      exists = resIndex.dimens.has(name);
      pool = resIndex.dimens.keys();
    }

    if (!exists) {
      const suggestion = findClosestMatch(name, pool);
      const fixes: QuickFix[] = [];
      if (suggestion) {
        fixes.push({
          label: `Replace with '${suggestion}'`,
          edits: [{ start: nameStart, end: nameEnd, replacement: suggestion }],
        });
      }
      if (kind === 'string') {
        fixes.push(...makeStringResourceQuickFix(resIndex, name, allFiles));
      }
      const listPreview = [...pool].slice(0, 4).join(', ');
      diagnostics.push(
        makeDiag(
          file.path,
          file.content,
          m.index,
          nameEnd,
          'error',
          'UNRESOLVED_RESOURCE',
          `Unresolved reference: R.${kind}.${name}`,
          suggestion
            ? `No ${kind} resource named '${name}' exists in res/. Did you mean '${suggestion}'?`
            : `No ${kind} resource named '${name}' was found in project resources.${listPreview ? ` Available: ${listPreview}.` : ''}`,
          fixes
        )
      );
    }
  }
  return diagnostics;
}

function analyzeKotlin(
  file: ProjectFile,
  allFiles: ProjectFile[],
  resIndex: ResourceIndex,
  projectClasses: Set<string>
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const content = file.content;
  const masked = blankCommentsAndStrings(content);

  // 1. Delimiter matching
  diagnostics.push(...checkBalancedDelimiters(file, masked));

  // 2. Unclosed string literals per line
  const lines = content.split('\n');
  let runningOffset = 0;
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const trimmed = line.trim();
    if (!trimmed.startsWith('//') && !trimmed.startsWith('*')) {
      let quoteCount = 0;
      let lastQuoteIdx = -1;
      for (let ci = 0; ci < line.length; ci++) {
        if (line[ci] === '/' && line[ci + 1] === '/') break;
        if (line[ci] === '\\') {
          ci++;
          continue;
        }
        if (line[ci] === '"') {
          quoteCount++;
          lastQuoteIdx = ci;
        }
      }
      if (quoteCount % 2 === 1) {
        const start = runningOffset + lastQuoteIdx;
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            start,
            runningOffset + line.length,
            'error',
            'UNCLOSED_STRING',
            'Unterminated string literal',
            'Add a closing double quote (") before the end of the line.',
            [
              {
                label: 'Close string literal',
                edits: [{ start: runningOffset + line.length, end: runningOffset + line.length, replacement: '"' }],
              },
            ]
          )
        );
      }
    }
    runningOffset += line.length + 1;
  }

  // 3. Collect imports, declared locals, vals, vars, functions, classes, params
  const importedClasses = new Set<string>();
  const importRe = /^\s*import\s+([a-zA-Z0-9_.*]+)/gm;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(masked))) {
    const fq = m[1];
    const parts = fq.split('.');
    importedClasses.add(parts[parts.length - 1]);
  }

  const declaredVals = new Map<string, number>();
  const declaredVars = new Set<string>();
  const declaredSymbols = new Set<string>();

  // val / var declarations
  const declRe = /\b(val|var)\s+([a-zA-Z_][a-zA-Z0-9_]*)/g;
  while ((m = declRe.exec(masked))) {
    const kind = m[1];
    const name = m[2];
    declaredSymbols.add(name);
    if (kind === 'val') declaredVals.set(name, m.index + m[0].indexOf(name));
    else declaredVars.add(name);
  }

  // fun declarations & parameters
  const funRe = /\bfun\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)/g;
  while ((m = funRe.exec(masked))) {
    declaredSymbols.add(m[1]);
    const params = m[2].split(',');
    for (const p of params) {
      const pm = p.trim().match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:/);
      if (pm) declaredSymbols.add(pm[1]);
    }
  }

  // class/object/interface declarations
  const clsRe = /\b(?:class|object|interface|enum\s+class)\s+([A-Z][a-zA-Z0-9_]*)/g;
  while ((m = clsRe.exec(masked))) {
    declaredSymbols.add(m[1]);
  }

  // 4. Reassignment to `val`
  for (const [valName] of declaredVals) {
    const assignRe = new RegExp(`(?<!\\bval\\s)(?<!\\bvar\\s)(?<!\\.)\\b${valName}\\s*(?:=(?!=)|\\+=|-=|\\*=|/=)`, 'g');
    let am: RegExpExecArray | null;
    while ((am = assignRe.exec(masked))) {
      // Ensure it's not the declaration line itself
      const lineStart = masked.lastIndexOf('\n', am.index) + 1;
      const beforeOnLine = masked.slice(lineStart, am.index);
      if (/\bval\s*$/.test(beforeOnLine) || /\bval\s+.*,\s*$/.test(beforeOnLine)) continue;
      if (/\bvar\s+/.test(beforeOnLine) && beforeOnLine.includes(`${valName}`)) continue;
      const isDecl = new RegExp(`\\bval\\s+${valName}\\b`).test(masked.slice(lineStart, am.index + valName.length + 1));
      if (isDecl) continue;

      const valDeclIdx = declaredVals.get(valName) ?? 0;
      const kwIdx = Math.max(0, content.lastIndexOf('val', valDeclIdx));
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          am.index,
          am.index + valName.length,
          'error',
          'VAL_REASSIGNMENT',
          `Val '${valName}' cannot be reassigned`,
          `'${valName}' is declared as an immutable 'val'. Change it to 'var' to allow mutation.`,
          [
            {
              label: `Change 'val ${valName}' to 'var ${valName}'`,
              edits: [{ start: kwIdx, end: kwIdx + 3, replacement: 'var' }],
            },
          ]
        )
      );
    }
  }

  // 5. Missing `super.onCreate(savedInstanceState)` inside onCreate
  const onCreateMatch = masked.match(/fun\s+onCreate\s*\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*Bundle\??\s*\)\s*\{/);
  if (onCreateMatch && onCreateMatch.index !== undefined) {
    const paramName = onCreateMatch[1];
    const bodyStart = onCreateMatch.index + onCreateMatch[0].length;
    const bodySnippet = masked.slice(bodyStart, bodyStart + 600);
    if (!new RegExp(`super\\.onCreate\\s*\\(\\s*${paramName}\\s*\\)`).test(bodySnippet)) {
      const fnIdx = onCreateMatch.index + onCreateMatch[0].indexOf('onCreate');
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          fnIdx,
          fnIdx + 'onCreate'.length,
          'error',
          'MISSING_SUPER_CALL',
          'Overriding method should call super.onCreate()',
          `Activity.onCreate() must call super.onCreate(${paramName}) or Android will throw SuperNotCalledException at runtime.`,
          [
            {
              label: `Insert super.onCreate(${paramName})`,
              edits: [
                {
                  start: bodyStart,
                  end: bodyStart,
                  replacement: `\n        super.onCreate(${paramName})`,
                },
              ],
            },
          ]
        )
      );
    }
  }

  // 6. Missing `override` modifier on lifecycle methods
  const rawLifecycleRe = /(^[ \t]*)(?:open\s+|public\s+|protected\s+)?fun\s+(onCreate|onStart|onResume|onPause|onStop|onDestroy|onCreateView)\s*\(/gm;
  while ((m = rawLifecycleRe.exec(masked))) {
    const lineStart = masked.lastIndexOf('\n', m.index) + 1;
    const linePrefix = masked.slice(lineStart, m.index + m[0].indexOf('fun'));
    if (!/\boverride\b/.test(linePrefix)) {
      const methodName = m[2];
      const nameStart = m.index + m[0].indexOf(methodName);
      const funStart = m.index + m[0].indexOf('fun');
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          nameStart,
          nameStart + methodName.length,
          'error',
          'MISSING_OVERRIDE',
          `'${methodName}' hides member of supertype and needs 'override' modifier`,
          `Add the 'override' keyword before 'fun ${methodName}' to satisfy Kotlin inheritance rules.`,
          [
            {
              label: "Add 'override' modifier",
              edits: [{ start: funStart, end: funStart, replacement: 'override ' }],
            },
          ]
        )
      );
    }
  }

  // 7. Resource reference checks (R.id.*, R.layout.*, R.string.*, R.color.*, R.menu.*)
  diagnostics.push(...checkResourceRefsInCode(file, masked, resIndex, allFiles));

  // 8. Check missing imports for known Android classes & unresolved function calls
  const importOffset = findImportInsertOffset(content);
  const allKnownSymbols = new Set<string>([
    ...KOTLIN_KEYWORDS,
    ...KOTLIN_STDLIB_SYMBOLS,
    ...declaredSymbols,
    ...importedClasses,
    ...projectClasses,
  ]);

  const seenMissingImports = new Set<string>();
  const tokenRe = /\b([A-Za-z_][A-Za-z0-9_]*)\b/g;
  while ((m = tokenRe.exec(masked))) {
    const word = m[1];
    const start = m.index;
    const end = start + word.length;
    const lineStart = masked.lastIndexOf('\n', start) + 1;
    const lineText = masked.slice(lineStart, masked.indexOf('\n', start) === -1 ? masked.length : masked.indexOf('\n', start));

    // Skip package / import lines
    if (/^\s*(package|import)\s+/.test(lineText)) continue;
    // Skip member access after `.`
    const prevChar = masked[start - 1];
    if (prevChar === '.') continue;
    // Skip named parameter labels like `foo =`
    if (/^\s*:\s*/.test(masked.slice(end)) && /\(\s*$/.test(masked.slice(Math.max(0, start - 20), start))) continue;

    // Missing Android import?
    if (ANDROID_CLASS_IMPORTS[word] && !importedClasses.has(word) && !declaredSymbols.has(word)) {
      if (!seenMissingImports.has(word)) {
        seenMissingImports.add(word);
        const fq = ANDROID_CLASS_IMPORTS[word];
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            start,
            end,
            'error',
            'MISSING_IMPORT',
            `Unresolved reference: ${word}`,
            `'${word}' is part of Android SDK (${fq}) but is not imported in this file.`,
            [
              {
                label: `Import ${fq}`,
                edits: [{ start: importOffset, end: importOffset, replacement: `import ${fq}\n` }],
              },
            ]
          )
        );
      }
      continue;
    }

    // Unresolved function call: word(...)
    const afterWord = masked.slice(end);
    const isCall = /^\s*\(/.test(afterWord);
    const isDecl = /\b(fun|class|object|interface)\s+$/.test(masked.slice(Math.max(0, start - 16), start));
    if (isCall && !isDecl && !allKnownSymbols.has(word) && !ANDROID_CLASS_IMPORTS[word]) {
      const suggestion = findClosestMatch(word, allKnownSymbols);
      const fixes: QuickFix[] = [];
      if (suggestion) {
        fixes.push({
          label: `Replace with '${suggestion}'`,
          edits: [{ start, end, replacement: suggestion }],
        });
      } else if (/^[a-z]/.test(word)) {
        fixes.push({
          label: `Create stub function '${word}()'`,
          edits: [
            {
              start: Math.max(0, content.lastIndexOf('}')),
              end: Math.max(0, content.lastIndexOf('}')),
              replacement: `\n    private fun ${word}() {\n        // TODO: Implement ${word}\n    }\n`,
            },
          ],
        });
      }
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          start,
          end,
          'error',
          'UNRESOLVED_REFERENCE',
          `Unresolved reference: ${word}`,
          suggestion
            ? `Function or symbol '${word}' is not declared in this scope. Did you mean '${suggestion}'?`
            : `Function or symbol '${word}' is not declared or imported in this file.`,
          fixes
        )
      );
      continue;
    }

    // Unresolved uppercase type annotation (e.g. `: MyUnknownType` or `<MyUnknownType>`)
    if (/^[A-Z][a-zA-Z0-9_]+$/.test(word) && !allKnownSymbols.has(word) && !ANDROID_CLASS_IMPORTS[word]) {
      const prevTrimmed = masked.slice(Math.max(0, start - 12), start).trimEnd();
      if (prevTrimmed.endsWith(':') || prevTrimmed.endsWith('<')) {
        const suggestion = findClosestMatch(word, [...Object.keys(ANDROID_CLASS_IMPORTS), ...projectClasses, ...KOTLIN_STDLIB_SYMBOLS]);
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            start,
            end,
            'error',
            'UNRESOLVED_TYPE',
            `Unresolved type: ${word}`,
            suggestion
              ? `Type '${word}' could not be resolved. Did you mean '${suggestion}'?`
              : `Type '${word}' is not defined in this project or imported.`,
            suggestion && ANDROID_CLASS_IMPORTS[suggestion]
              ? [
                  {
                    label: `Replace with '${suggestion}' and import`,
                    edits: [
                      { start, end, replacement: suggestion },
                      {
                        start: importOffset,
                        end: importOffset,
                        replacement: `import ${ANDROID_CLASS_IMPORTS[suggestion]}\n`,
                      },
                    ],
                  },
                ]
              : []
          )
        );
      }
    }
  }

  // 9. Unused local var/val warnings (gentle check for single-occurrence local declarations)
  for (const [valName, idx] of declaredVals) {
    // Skip Kotlin data class constructor properties and class/object properties (only flag locals inside functions)
    const before = masked.slice(0, idx);
    const openBraces = (before.match(/\{/g) ?? []).length;
    const closeBraces = (before.match(/\}/g) ?? []).length;
    const braceDepth = openBraces - closeBraces;
    if (braceDepth < 2) continue;
    const uses = masked.match(new RegExp(`\\b${valName}\\b`, 'g')) ?? [];
    if (uses.length <= 1 && !valName.startsWith('_')) {
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          idx,
          idx + valName.length,
          'warning',
          'UNUSED_VARIABLE',
          `Variable '${valName}' is never used`,
          `Consider removing '${valName}' or referencing it inside your logic.`,
          []
        )
      );
    }
  }

  // 10. Info hint for deprecated Kotlin synthetic imports
  const synthMatch = content.match(/import\s+kotlinx\.android\.synthetic\.[^\n]+/);
  if (synthMatch && synthMatch.index !== undefined) {
    diagnostics.push(
      makeDiag(
        file.path,
        content,
        synthMatch.index,
        synthMatch.index + synthMatch[0].length,
        'warning',
        'DEPRECATED_SYNTHETIC',
        'Kotlin Android Extensions synthetics are deprecated',
        'Migrate to ViewBinding or findViewById() for safe view references.',
        []
      )
    );
  }

  return diagnostics;
}

function analyzeJava(
  file: ProjectFile,
  allFiles: ProjectFile[],
  resIndex: ResourceIndex,
  projectClasses: Set<string>
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const content = file.content;
  const masked = blankCommentsAndStrings(content);

  diagnostics.push(...checkBalancedDelimiters(file, masked));
  diagnostics.push(...checkResourceRefsInCode(file, masked, resIndex, allFiles));

  // Missing semicolon check on simple statement lines
  const lines = content.split('\n');
  const maskedLines = masked.split('\n');
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const mLine = maskedLines[i].trimEnd();
    const trimmed = mLine.trim();
    if (
      trimmed.length > 0 &&
      !trimmed.endsWith(';') &&
      !trimmed.endsWith('{') &&
      !trimmed.endsWith('}') &&
      !trimmed.endsWith(',') &&
      !trimmed.endsWith('(') &&
      !trimmed.endsWith('->') &&
      !trimmed.endsWith(':') &&
      !trimmed.startsWith('@') &&
      !trimmed.startsWith('if ') &&
      !trimmed.startsWith('else') &&
      !trimmed.startsWith('for ') &&
      !trimmed.startsWith('while ') &&
      !trimmed.startsWith('switch ') &&
      !trimmed.startsWith('try') &&
      !trimmed.startsWith('catch') &&
      !trimmed.startsWith('public class') &&
      !trimmed.startsWith('class ') &&
      /^(package|import|return|int|long|double|float|boolean|String|TextView|Button|Intent|Log|Toast|[a-zA-Z_][a-zA-Z0-9_.]*\s*\(.*\)|[a-zA-Z_][a-zA-Z0-9_.]*\s*=\s*.+)$/.test(
        trimmed
      )
    ) {
      const endOffset = offset + raw.trimEnd().length;
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          Math.max(offset, endOffset - 1),
          endOffset,
          'error',
          'MISSING_SEMICOLON',
          "Missing ';' at end of statement",
          'Java statements must end with a semicolon.',
          [
            {
              label: "Insert ';'",
              edits: [{ start: endOffset, end: endOffset, replacement: ';' }],
            },
          ]
        )
      );
    }
    offset += raw.length + 1;
  }

  // Class name matches filename
  const fileBase = file.path.split('/').pop()?.replace(/\.java$/i, '') ?? '';
  const pubClass = masked.match(/\bpublic\s+class\s+([A-Z][a-zA-Z0-9_]*)/);
  if (pubClass && pubClass.index !== undefined && pubClass[1] !== fileBase) {
    const start = pubClass.index + pubClass[0].indexOf(pubClass[1]);
    diagnostics.push(
      makeDiag(
        file.path,
        content,
        start,
        start + pubClass[1].length,
        'error',
        'CLASS_FILE_MISMATCH',
        `Public class '${pubClass[1]}' should match filename '${fileBase}.java'`,
        `Java requires a public top-level class name to match its source file name.`,
        [
          {
            label: `Rename class to '${fileBase}'`,
            edits: [{ start, end: start + pubClass[1].length, replacement: fileBase }],
          },
        ]
      )
    );
  }

  // Missing Android imports
  const importedClasses = new Set<string>();
  const importRe = /^\s*import\s+([a-zA-Z0-9_.*]+)\s*;/gm;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(masked))) {
    const parts = m[1].split('.');
    importedClasses.add(parts[parts.length - 1]);
  }
  const importOffset = findImportInsertOffset(content);
  const seen = new Set<string>();
  const wordRe = /\b([A-Z][a-zA-Z0-9_]*)\b/g;
  while ((m = wordRe.exec(masked))) {
    const word = m[1];
    if (
      ANDROID_CLASS_IMPORTS[word] &&
      !importedClasses.has(word) &&
      !projectClasses.has(word) &&
      !JAVA_KEYWORDS.has(word) &&
      !seen.has(word)
    ) {
      seen.add(word);
      const fq = ANDROID_CLASS_IMPORTS[word];
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          m.index,
          m.index + word.length,
          'error',
          'MISSING_IMPORT',
          `Cannot find symbol: class ${word}`,
          `'${word}' belongs to ${fq} and must be imported.`,
          [
            {
              label: `Import ${fq}`,
              edits: [{ start: importOffset, end: importOffset, replacement: `import ${fq};\n` }],
            },
          ]
        )
      );
    }
  }

  // Missing @Override on lifecycle methods
  const lifeRe = /(?:public|protected)\s+\w+\s+(onCreate|onStart|onResume|onPause|onStop|onDestroy|onCreateView)\s*\(/g;
  while ((m = lifeRe.exec(masked))) {
    const prevBlock = content.slice(Math.max(0, m.index - 40), m.index);
    if (!/@Override/.test(prevBlock)) {
      const start = m.index + m[0].indexOf(m[1]);
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          start,
          start + m[1].length,
          'warning',
          'MISSING_OVERRIDE_ANNOTATION',
          `Missing @Override annotation on '${m[1]}'`,
          'Adding @Override helps the compiler verify the method signature matches AppCompatActivity or Fragment.',
          [
            {
              label: 'Add @Override',
              edits: [{ start: m.index, end: m.index, replacement: '@Override\n    ' }],
            },
          ]
        )
      );
    }
  }

  return diagnostics;
}

interface XmlOpenTag {
  name: string;
  startOffset: number;
  nameEndOffset: number;
  openTagEnd: number;
  attrs: Map<string, { value: string; start: number; end: number; valueStart: number; valueEnd: number }>;
  hasIntentFilter?: boolean;
  selfClosing: boolean;
}

function analyzeXml(
  file: ProjectFile,
  allFiles: ProjectFile[],
  resIndex: ResourceIndex
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const content = file.content;
  const path = file.path.replace(/\\/g, '/');
  const isLayout = path.includes('/res/layout/');
  const isManifest = path.endsWith('AndroidManifest.xml');
  const isValues = path.includes('/res/values/');

  const tagStack: XmlOpenTag[] = [];
  const seenIds = new Set<string>();
  const seenValueNames = new Set<string>();

  // Skip XML declaration and comments while parsing tags
  let i = 0;
  const len = content.length;
  let rootChecked = false;

  while (i < len) {
    const lt = content.indexOf('<', i);
    if (lt === -1) break;

    // XML comment
    if (content.startsWith('<!--', lt)) {
      const endComment = content.indexOf('-->', lt + 4);
      if (endComment === -1) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt,
            Math.min(len, lt + 10),
            'error',
            'XML_UNCLOSED_COMMENT',
            'Unclosed XML comment',
            'Comments started with <!-- must be closed with -->.',
            [{ label: 'Close comment', edits: [{ start: len, end: len, replacement: ' -->' }] }]
          )
        );
        break;
      }
      i = endComment + 3;
      continue;
    }

    // XML processing instruction <?xml ...?>
    if (content.startsWith('<?', lt)) {
      const endPi = content.indexOf('?>', lt + 2);
      if (endPi === -1) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt,
            Math.min(len, lt + 10),
            'error',
            'XML_SYNTAX',
            'Unclosed XML declaration',
            'Close the declaration with ?>.'
          )
        );
        break;
      }
      i = endPi + 2;
      continue;
    }

    // Closing tag </Tag>
    if (content[lt + 1] === '/') {
      const gt = content.indexOf('>', lt + 2);
      if (gt === -1) {
        diagnostics.push(
          makeDiag(file.path, content, lt, len, 'error', 'XML_SYNTAX', 'Unclosed closing tag', "Add '>' to complete the tag.")
        );
        break;
      }
      const closeName = content.slice(lt + 2, gt).trim();
      const top = tagStack[tagStack.length - 1];
      if (!top) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt,
            gt + 1,
            'error',
            'XML_UNEXPECTED_CLOSE',
            `Unexpected closing tag </${closeName}>`,
            'There is no matching opening tag for this closing element.'
          )
        );
      } else if (top.name !== closeName) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt + 2,
            lt + 2 + closeName.length,
            'error',
            'XML_MISMATCHED_TAG',
            `Mismatched closing tag </${closeName}>, expected </${top.name}>`,
            `The element <${top.name}> opened on line ${offsetToLineCol(content, top.startOffset).line} must be closed with </${top.name}>.`,
            [
              {
                label: `Replace with </${top.name}>`,
                edits: [{ start: lt + 2, end: gt, replacement: top.name }],
              },
            ]
          )
        );
        tagStack.pop();
      } else {
        // Check AndroidManifest activity with intent-filter missing android:exported
        if (isManifest && top.name === 'activity' && top.hasIntentFilter && !top.attrs.has('android:exported')) {
          diagnostics.push(
            makeDiag(
              file.path,
              content,
              top.startOffset + 1,
              top.nameEndOffset,
              'error',
              'MANIFEST_MISSING_EXPORTED',
              'Activity with <intent-filter> must declare android:exported',
              'Starting with Android 12 (API 31), every activity with an intent filter must explicitly set android:exported="true" or "false".',
              [
                {
                  label: 'Add android:exported="true"',
                  edits: [
                    {
                      start: top.nameEndOffset,
                      end: top.nameEndOffset,
                      replacement: ' android:exported="true"',
                    },
                  ],
                },
              ]
            )
          );
        }
        tagStack.pop();
      }
      i = gt + 1;
      continue;
    }

    // Opening or self-closing tag <Tag ...>
    let gt = -1;
    let inQuote: string | null = null;
    for (let k = lt + 1; k < len; k++) {
      const ch = content[k];
      if (inQuote) {
        if (ch === inQuote) inQuote = null;
      } else {
        if (ch === '"' || ch === "'") inQuote = ch;
        else if (ch === '>') {
          gt = k;
          break;
        }
      }
    }

    if (gt === -1) {
      diagnostics.push(
        makeDiag(
          file.path,
          content,
          lt,
          Math.min(len, lt + 24),
          'error',
          'XML_UNCLOSED_TAG',
          'Unclosed XML tag',
          "Missing closing '>' character for this XML element.",
          [{ label: "Insert '>'", edits: [{ start: len, end: len, replacement: '>' }] }]
        )
      );
      break;
    }

    const inside = content.slice(lt + 1, gt);
    const selfClosing = inside.trimEnd().endsWith('/');
    const cleanInside = selfClosing ? inside.replace(/\/\s*$/, '') : inside;
    const tagNameMatch = cleanInside.match(/^\s*([A-Za-z_][A-Za-z0-9_.:-]*)/);
    if (!tagNameMatch) {
      i = gt + 1;
      continue;
    }
    const tagName = tagNameMatch[1];
    const nameOffsetInTag = cleanInside.indexOf(tagName);
    const nameEndOffset = lt + 1 + nameOffsetInTag + tagName.length;
    const attrs = new Map<string, { value: string; start: number; end: number; valueStart: number; valueEnd: number }>();

    // Parse attributes
    const attrStartBase = lt + 1 + nameOffsetInTag + tagName.length;
    const attrText = cleanInside.slice(nameOffsetInTag + tagName.length);
    const attrRe = /([A-Za-z_][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let am: RegExpExecArray | null;
    while ((am = attrRe.exec(attrText))) {
      const attrName = am[1];
      const aStart = attrStartBase + am.index;
      const aEnd = aStart + am[0].length;
      const rawVal = am[2] ?? am[3] ?? am[4] ?? '';
      const isUnquoted = am[4] !== undefined;

      if (isUnquoted) {
        const valIdx = aStart + am[0].indexOf(am[4]);
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            valIdx,
            valIdx + am[4].length,
            'error',
            'XML_UNQUOTED_ATTR',
            `Attribute value '${am[4]}' must be enclosed in quotes`,
            `XML requires quotes around all attribute values, e.g. ${attrName}="${am[4]}".`,
            [
              {
                label: `Wrap in quotes: "${am[4]}"`,
                edits: [{ start: valIdx, end: valIdx + am[4].length, replacement: `"${am[4]}"` }],
              },
            ]
          )
        );
      }

      if (attrs.has(attrName)) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            aStart,
            aStart + attrName.length,
            'error',
            'XML_DUPLICATE_ATTR',
            `Duplicate attribute '${attrName}'`,
            `Element <${tagName}> already defines '${attrName}'.`
          )
        );
      } else {
        const vOffset = am[0].indexOf(rawVal);
        const valueStart = aStart + (vOffset >= 0 ? vOffset : attrName.length + 1);
        attrs.set(attrName, {
          value: rawVal,
          start: aStart,
          end: aEnd,
          valueStart,
          valueEnd: valueStart + rawVal.length,
        });
      }

      // Resource reference validation inside attribute values
      const resRef = rawVal.match(/^@(string|color|dimen|layout|menu|id)\/([a-zA-Z0-9_]+)$/);
      if (resRef) {
        const rKind = resRef[1];
        const rName = resRef[2];
        let found = true;
        let pool: Iterable<string> = [];
        if (rKind === 'string') {
          found = resIndex.strings.has(rName);
          pool = resIndex.strings.keys();
        } else if (rKind === 'color') {
          found = resIndex.colors.has(rName);
          pool = resIndex.colors.keys();
        } else if (rKind === 'dimen') {
          found = resIndex.dimens.has(rName);
          pool = resIndex.dimens.keys();
        } else if (rKind === 'layout') {
          found = resIndex.layouts.has(rName);
          pool = resIndex.layouts.keys();
        } else if (rKind === 'menu') {
          found = resIndex.menus.has(rName);
          pool = resIndex.menus.keys();
        } else if (rKind === 'id') {
          found = resIndex.ids.has(rName);
          pool = resIndex.ids.keys();
        }
        if (!found) {
          const suggestion = findClosestMatch(rName, pool);
          const vIdx = aStart + am[0].indexOf(rawVal);
          const fixes: QuickFix[] = [];
          if (suggestion) {
            fixes.push({
              label: `Replace with '@${rKind}/${suggestion}'`,
              edits: [{ start: vIdx, end: vIdx + rawVal.length, replacement: `@${rKind}/${suggestion}` }],
            });
          }
          if (rKind === 'string') {
            fixes.push(...makeStringResourceQuickFix(resIndex, rName, allFiles));
          }
          diagnostics.push(
            makeDiag(
              file.path,
              content,
              vIdx,
              vIdx + rawVal.length,
              'error',
              'UNRESOLVED_RESOURCE',
              `Cannot resolve resource '@${rKind}/${rName}'`,
              suggestion
                ? `No ${rKind} named '${rName}' exists in res/. Did you mean '${suggestion}'?`
                : `No ${rKind} resource named '${rName}' was found in the project.`,
              fixes
            )
          );
        }
      }

      // Duplicate android:id in layout
      if (isLayout && attrName === 'android:id') {
        const idm = rawVal.match(/^@\+id\/([a-zA-Z0-9_]+)$/);
        if (idm) {
          if (seenIds.has(idm[1])) {
            diagnostics.push(
              makeDiag(
                file.path,
                content,
                aStart,
                aEnd,
                'warning',
                'DUPLICATE_VIEW_ID',
                `Duplicate view ID '@+id/${idm[1]}'`,
                'Each view inside a layout should have a unique android:id so findViewById() targets the right widget.'
              )
            );
          } else {
            seenIds.add(idm[1]);
          }
        }
      }

      // Warn on dp used for textSize (prefer sp)
      if (isLayout && attrName === 'android:textSize' && /^\d+(\.\d+)?dp$/.test(rawVal)) {
        const vIdx = aStart + am[0].indexOf(rawVal);
        const spVal = rawVal.replace(/dp$/, 'sp');
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            vIdx,
            vIdx + rawVal.length,
            'warning',
            'SP_DIMENSION_EXPECTED',
            `Should use 'sp' instead of 'dp' for textSize`,
            'Scale-independent pixels (sp) respect the user’s system font size accessibility preference.',
            [
              {
                label: `Change '${rawVal}' to '${spVal}'`,
                edits: [{ start: vIdx, end: vIdx + rawVal.length, replacement: spVal }],
              },
            ]
          )
        );
      }

      // Validate layout_width / layout_height values
      if (
        isLayout &&
        (attrName === 'android:layout_width' || attrName === 'android:layout_height') &&
        !/^(match_parent|wrap_content|fill_parent|\d+(\.\d+)?(dp|px|sp)|@dimen\/[a-zA-Z0-9_]+)$/.test(rawVal)
      ) {
        const vIdx = aStart + am[0].indexOf(rawVal);
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            vIdx,
            vIdx + rawVal.length,
            'error',
            'INVALID_DIMENSION',
            `Invalid ${attrName.replace('android:', '')} value '${rawVal}'`,
            'Expected match_parent, wrap_content, or a dimension like 24dp.',
            [
              {
                label: 'Use "wrap_content"',
                edits: [{ start: vIdx, end: vIdx + rawVal.length, replacement: 'wrap_content' }],
              },
              {
                label: 'Use "match_parent"',
                edits: [{ start: vIdx, end: vIdx + rawVal.length, replacement: 'match_parent' }],
              },
            ]
          )
        );
      }
    }

    // Track intent-filter inside activity
    if (isManifest && tagName === 'intent-filter') {
      const parent = tagStack[tagStack.length - 1];
      if (parent && parent.name === 'activity') parent.hasIntentFilter = true;
    }

    // Root namespace check
    if (!rootChecked) {
      rootChecked = true;
      if ((isLayout || isManifest) && !attrs.has('xmlns:android')) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt + 1,
            nameEndOffset,
            'error',
            'MISSING_XMLNS',
            'Missing xmlns:android namespace declaration',
            'Root Android XML elements require xmlns:android="http://schemas.android.com/apk/res/android".',
            [
              {
                label: 'Add xmlns:android namespace',
                edits: [
                  {
                    start: nameEndOffset,
                    end: nameEndOffset,
                    replacement: ' xmlns:android="http://schemas.android.com/apk/res/android"',
                  },
                ],
              },
            ]
          )
        );
      }
    }

    // Layout view required attributes: layout_width & layout_height
    if (isLayout && XML_VIEW_TAGS.has(tagName)) {
      if (!attrs.has('android:layout_width')) {
        const defaultWidth = tagName.includes('Layout') ? 'match_parent' : 'wrap_content';
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt + 1,
            nameEndOffset,
            'error',
            'MISSING_LAYOUT_ATTR',
            `<${tagName}> is missing required attribute android:layout_width`,
            'Every Android View requires both android:layout_width and android:layout_height or inflation will throw InflateException.',
            [
              {
                label: `Add android:layout_width="${defaultWidth}"`,
                edits: [
                  {
                    start: nameEndOffset,
                    end: nameEndOffset,
                    replacement: `\n        android:layout_width="${defaultWidth}"`,
                  },
                ],
              },
            ]
          )
        );
      }
      if (!attrs.has('android:layout_height')) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt + 1,
            nameEndOffset,
            'error',
            'MISSING_LAYOUT_ATTR',
            `<${tagName}> is missing required attribute android:layout_height`,
            'Every Android View requires both android:layout_width and android:layout_height or inflation will throw InflateException.',
            [
              {
                label: 'Add android:layout_height="wrap_content"',
                edits: [
                  {
                    start: nameEndOffset,
                    end: nameEndOffset,
                    replacement: `\n        android:layout_height="wrap_content"`,
                  },
                ],
              },
            ]
          )
        );
      }
    }

    // Manifest <activity> checks
    if (isManifest && tagName === 'activity') {
      const nameAttr = attrs.get('android:name');
      if (!nameAttr) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt + 1,
            nameEndOffset,
            'error',
            'MANIFEST_MISSING_NAME',
            '<activity> is missing required attribute android:name',
            'Specify the activity class name, e.g. android:name=".MainActivity".',
            [
              {
                label: 'Add android:name=".MainActivity"',
                edits: [
                  {
                    start: nameEndOffset,
                    end: nameEndOffset,
                    replacement: ' android:name=".MainActivity"',
                  },
                ],
              },
            ]
          )
        );
      } else {
        const shortName = nameAttr.value.split('.').pop() ?? '';
        if (shortName && !resIndex.activities.has(shortName)) {
          diagnostics.push(
            makeDiag(
              file.path,
              content,
              nameAttr.valueStart,
              nameAttr.valueEnd,
              'error',
              'UNRESOLVED_ACTIVITY',
              `Activity class '${nameAttr.value}' not found in project`,
              `No Kotlin or Java class named '${shortName}' extends AppCompatActivity.`,
              []
            )
          );
        }
      }
      if (selfClosing && !attrs.has('android:exported')) {
        // Optional unless intent-filter is present (checked above for paired tags)
      }
    }

    // Values XML checks (strings.xml / colors.xml)
    if (isValues && (tagName === 'string' || tagName === 'color' || tagName === 'dimen')) {
      const nameAttr = attrs.get('name');
      if (!nameAttr) {
        diagnostics.push(
          makeDiag(
            file.path,
            content,
            lt + 1,
            nameEndOffset,
            'error',
            'MISSING_RESOURCE_NAME',
            `<${tagName}> resource is missing 'name' attribute`,
            `Every <${tagName}> entry must have a unique name="..." identifier.`
          )
        );
      } else {
        const key = `${tagName}:${nameAttr.value}`;
        if (seenValueNames.has(key)) {
          diagnostics.push(
            makeDiag(
              file.path,
              content,
              nameAttr.valueStart,
              nameAttr.valueEnd,
              'error',
              'DUPLICATE_RESOURCE',
              `Duplicate ${tagName} resource '${nameAttr.value}'`,
              `Another <${tagName}> entry with the same name already exists in this file.`
            )
          );
        }
        seenValueNames.add(key);
      }

      if (tagName === 'color' && !selfClosing) {
        const closeTag = content.indexOf('</color>', gt + 1);
        if (closeTag !== -1) {
          const val = content.slice(gt + 1, closeTag).trim();
          if (val && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(val) && !val.startsWith('@color/')) {
            const vStart = gt + 1 + content.slice(gt + 1, closeTag).indexOf(val);
            diagnostics.push(
              makeDiag(
                file.path,
                content,
                vStart,
                vStart + val.length,
                'error',
                'INVALID_COLOR',
                `Invalid color value '${val}'`,
                'Use a hex color code like #059669 or #FF059669, or reference another @color resource.',
                [
                  {
                    label: 'Replace with #059669',
                    edits: [{ start: vStart, end: vStart + val.length, replacement: '#059669' }],
                  },
                ]
              )
            );
          }
        }
      }
    }

    if (!selfClosing) {
      tagStack.push({
        name: tagName,
        startOffset: lt,
        nameEndOffset,
        openTagEnd: gt,
        attrs,
        selfClosing: false,
      });
    }

    i = gt + 1;
  }

  for (const open of tagStack) {
    diagnostics.push(
      makeDiag(
        file.path,
        content,
        open.startOffset,
        open.nameEndOffset,
        'error',
        'XML_UNCLOSED_TAG',
        `Unclosed element <${open.name}>`,
        `Add a closing </${open.name}> tag to complete the XML document.`,
        [
          {
            label: `Insert </${open.name}>`,
            edits: [{ start: content.length, end: content.length, replacement: `\n</${open.name}>` }],
          },
        ]
      )
    );
  }

  return diagnostics;
}

function analyzeGradle(file: ProjectFile): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const content = file.content;
  const masked = blankCommentsAndStrings(content);
  diagnostics.push(...checkBalancedDelimiters(file, masked));

  const minSdkM = content.match(/minSdk\s*=\s*(\d+)/);
  const targetSdkM = content.match(/targetSdk\s*=\s*(\d+)/);
  const compileSdkM = content.match(/compileSdk\s*=\s*(\d+)/);

  if (!/namespace\s*=/.test(content)) {
    diagnostics.push(
      makeDiag(
        file.path,
        content,
        0,
        Math.min(content.length, 10),
        'warning',
        'GRADLE_MISSING_NAMESPACE',
        'Missing android.namespace declaration',
        'Android Gradle Plugin 8+ requires declaring namespace = "com.example.app" inside the android block.'
      )
    );
  }
  if (!compileSdkM) {
    diagnostics.push(
      makeDiag(
        file.path,
        content,
        0,
        Math.min(content.length, 10),
        'error',
        'GRADLE_MISSING_COMPILE_SDK',
        'Missing compileSdk version',
        'Specify compileSdk = 35 inside android { }.'
      )
    );
  }
  if (minSdkM && targetSdkM && Number(minSdkM[1]) > Number(targetSdkM[1]) && minSdkM.index !== undefined) {
    diagnostics.push(
      makeDiag(
        file.path,
        content,
        minSdkM.index,
        minSdkM.index + minSdkM[0].length,
        'error',
        'GRADLE_SDK_RANGE',
        `minSdk (${minSdkM[1]}) cannot exceed targetSdk (${targetSdkM[1]})`,
        'Lower minSdk or raise targetSdk so the supported API range is valid.'
      )
    );
  }

  return diagnostics;
}

export function analyzeFile(
  file: ProjectFile,
  allFiles: ProjectFile[],
  precomputedIndex?: ResourceIndex
): Diagnostic[] {
  const resIndex = precomputedIndex ?? buildResourceIndex(allFiles);
  const projectClasses = collectProjectClasses(allFiles);

  let list: Diagnostic[];
  switch (file.language) {
    case 'kotlin':
      list = analyzeKotlin(file, allFiles, resIndex, projectClasses);
      break;
    case 'java':
      list = analyzeJava(file, allFiles, resIndex, projectClasses);
      break;
    case 'xml':
      list = analyzeXml(file, allFiles, resIndex);
      break;
    case 'gradle':
      list = analyzeGradle(file);
      break;
    default:
      list = [];
  }

  return list.sort((a, b) => a.line - b.line || a.column - b.column);
}

export function analyzeProject(files: ProjectFile[]): {
  diagnostics: Diagnostic[];
  byFile: Record<string, Diagnostic[]>;
  resourceIndex: ResourceIndex;
} {
  const resourceIndex = buildResourceIndex(files);
  const byFile: Record<string, Diagnostic[]> = {};
  const diagnostics: Diagnostic[] = [];

  for (const file of files) {
    const fileDiags = analyzeFile(file, files, resourceIndex);
    byFile[file.path] = fileDiags;
    diagnostics.push(...fileDiags);
  }

  return { diagnostics, byFile, resourceIndex };
}

/**
 * Applies a QuickFix immutably across one or more project files.
 */
export function applyQuickFix(
  files: ProjectFile[],
  sourceFilePath: string,
  fix: QuickFix
): ProjectFile[] {
  const editsByFile = new Map<string, typeof fix.edits>();
  for (const edit of fix.edits) {
    const target = edit.targetPath ?? sourceFilePath;
    const arr = editsByFile.get(target) ?? [];
    arr.push(edit);
    editsByFile.set(target, arr);
  }

  return files.map((file) => {
    const edits = editsByFile.get(file.path);
    if (!edits || edits.length === 0) return file;
    // Apply from end to start so offsets stay valid
    const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
    let next = file.content;
    for (const edit of sorted) {
      const s = Math.max(0, Math.min(edit.start, next.length));
      const e = Math.max(s, Math.min(edit.end, next.length));
      next = next.slice(0, s) + edit.replacement + next.slice(e);
    }
    return { ...file, content: next };
  });
}

export function extractSymbolOutline(file: ProjectFile): SymbolOutlineItem[] {
  const items: SymbolOutlineItem[] = [];
  const content = file.content;

  if (file.language === 'kotlin' || file.language === 'java') {
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      const lineNo = idx + 1;
      const cls = line.match(/\b(?:class|object|interface)\s+([A-Za-z0-9_]+)/);
      if (cls) items.push({ name: cls[1], kind: 'class', line: lineNo });
      const ktFun = line.match(/\bfun\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/);
      if (ktFun) items.push({ name: `${ktFun[1]}(${ktFun[2].trim() ? '...' : ''})`, kind: 'function', line: lineNo });
      const jFun = line.match(/\b(?:public|private|protected)\s+\w+\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*\{/);
      if (jFun && !cls) items.push({ name: `${jFun[1]}(${jFun[2].trim() ? '...' : ''})`, kind: 'function', line: lineNo });
      const prop = line.match(/\b(?:val|var)\s+([A-Za-z0-9_]+)\s*[=:]/);
      if (prop && idx < 40 && /^\s*(private|public|protected|override)?\s*(val|var)/.test(line)) {
        items.push({ name: prop[1], kind: 'property', line: lineNo });
      }
    });
  } else if (file.language === 'xml') {
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      const idm = line.match(/android:id\s*=\s*"@\+?id\/([a-zA-Z0-9_]+)"/);
      if (idm) items.push({ name: `@id/${idm[1]}`, kind: 'resource', line: idx + 1 });
      const resm = line.match(/<(string|color|dimen)\s+name="([^"]+)"/);
      if (resm) items.push({ name: `@${resm[1]}/${resm[2]}`, kind: 'resource', line: idx + 1 });
      const actm = line.match(/<activity[^>]*android:name="([^"]+)"/);
      if (actm) items.push({ name: actm[1], kind: 'component', line: idx + 1 });
    });
  }

  return items;
}
