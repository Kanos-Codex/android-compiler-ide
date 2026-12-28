export type FileLanguage = 'kotlin' | 'java' | 'xml' | 'gradle';

export interface ProjectFile {
  path: string;
  content: string;
  language: FileLanguage;
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface QuickFixEdit {
  start: number;
  end: number;
  replacement: string;
  /** Optional target file path when a quick fix creates/updates another file (e.g., strings.xml). */
  targetPath?: string;
}

export interface QuickFix {
  label: string;
  description?: string;
  edits: QuickFixEdit[];
}

export interface Diagnostic {
  id: string;
  filePath: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  detail: string;
  line: number; // 1-indexed
  column: number; // 1-indexed
  endLine: number; // 1-indexed
  endColumn: number; // 1-indexed
  startOffset: number;
  endOffset: number;
  quickFixes: QuickFix[];
}

export interface ResourceIndex {
  ids: Map<string, { filePath: string; line: number }[]>;
  strings: Map<string, { value: string; filePath: string; line: number }>;
  colors: Map<string, { value: string; filePath: string; line: number }>;
  dimens: Map<string, { value: string; filePath: string; line: number }>;
  layouts: Map<string, { filePath: string }>;
  menus: Map<string, { filePath: string }>;
  drawables: Set<string>;
  activities: Map<string, { filePath: string; className: string; fullName: string }>;
  fragments: Map<string, { filePath: string; className: string; fullName: string }>;
  packageName: string;
}

export interface BuildPhaseLog {
  phase: string;
  status: 'success' | 'failed' | 'skipped' | 'warning';
  durationMs: number;
  messages: string[];
}

export interface ParsedXmlNode {
  tag: string;
  attributes: Record<string, string>;
  children: ParsedXmlNode[];
  line: number;
  textContent?: string;
}

export interface SymbolOutlineItem {
  name: string;
  kind: 'class' | 'function' | 'property' | 'import' | 'resource' | 'component';
  line: number;
  detail?: string;
}

export interface BuildResult {
  success: boolean;
  timestamp: string;
  totalDurationMs: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  phases: BuildPhaseLog[];
  diagnostics: Diagnostic[];
  generatedRFile: string;
  dexStats: {
    classCount: number;
    methodCount: number;
    resourceCount: number;
    estimatedSizeKb: number;
  };
  manifestSummary: {
    packageName: string;
    launcherActivity: string | null;
    minSdk: string;
    targetSdk: string;
    compileSdk: string;
    activities: string[];
  };
  outlines: Record<string, SymbolOutlineItem[]>;
}

export interface LogcatEntry {
  id: string;
  timestamp: string;
  level: 'D' | 'I' | 'W' | 'E';
  tag: string;
  message: string;
}

export type TemplateId =
  | 'empty-activity'
  | 'bottom-navigation'
  | 'master-detail'
  | 'error-demo';

export type TemplateLanguage = 'kotlin' | 'java';

export interface ProjectTemplate {
  id: TemplateId;
  name: string;
  tagline: string;
  description: string;
  category: 'Starter' | 'Navigation' | 'Responsive' | 'Diagnostics';
  supportedLanguages: TemplateLanguage[];
  defaultLanguage: TemplateLanguage;
  defaultAppName: string;
  defaultPackage: string;
  minSdk: number;
  fileCount: number;
  highlights: string[];
}

export interface GeneratedProject {
  templateId: TemplateId;
  appName: string;
  packageName: string;
  language: TemplateLanguage;
  files: ProjectFile[];
}

export interface MasterDetailItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  details: string;
  updatedAt: string;
}
