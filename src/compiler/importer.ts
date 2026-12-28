import { detectFileLanguage } from './templates';
import { FileLanguage, ProjectFile } from './types';

export const IMPORT_ACCEPT = '.kt,.java,.xml,.kts,.gradle,.txt,.json';

/**
 * Infers language from file name and fallback content sniffing (e.g., when pasting raw code).
 */
export function inferLanguageFromContent(
  fileName: string,
  content: string
): FileLanguage {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.kt') && !lower.endsWith('.gradle.kts')) return 'kotlin';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.xml')) return 'xml';
  if (lower.endsWith('.gradle.kts') || lower.endsWith('.gradle')) return 'gradle';

  const trimmed = content.trim();
  if (trimmed.startsWith('<?xml') || /^<(LinearLayout|FrameLayout|RelativeLayout|ConstraintLayout|ScrollView|TextView|Button|manifest|resources|menu)\b/.test(trimmed)) {
    return 'xml';
  }
  if (/\bpublic\s+class\b/.test(trimmed) || /;\s*$/m.test(trimmed) && /\bimport\s+[a-z0-9_.]+;/.test(trimmed)) {
    return 'java';
  }
  if (/\bandroid\s*\{/.test(trimmed) && /\bcompileSdk\s*=/.test(trimmed)) {
    return 'gradle';
  }
  return detectFileLanguage(fileName);
}

/**
 * Resolves a smart Android project path for a file uploaded from a user's device.
 */
export function resolveImportedFilePath(
  rawFileName: string,
  content: string,
  projectPackageName: string
): { path: string; language: FileLanguage } {
  const cleanName = rawFileName.split(/[\\/]/).pop()?.trim() || 'ImportedFile.kt';
  const language = inferLanguageFromContent(cleanName, content);
  const lower = cleanName.toLowerCase();

  if (lower === 'androidmanifest.xml') {
    return { path: 'app/src/main/AndroidManifest.xml', language: 'xml' };
  }
  if (lower === 'build.gradle.kts' || lower === 'build.gradle') {
    return { path: `app/${cleanName}`, language: 'gradle' };
  }
  if (language === 'xml') {
    const trimmed = content.trim();
    if (
      lower === 'strings.xml' ||
      lower === 'colors.xml' ||
      lower === 'dimens.xml' ||
      lower === 'styles.xml' ||
      lower === 'themes.xml' ||
      /<resources[\s>]/.test(trimmed)
    ) {
      return { path: `app/src/main/res/values/${cleanName}`, language: 'xml' };
    }
    if (lower.includes('menu') || /<menu[\s>]/.test(trimmed)) {
      return { path: `app/src/main/res/menu/${cleanName}`, language: 'xml' };
    }
    return { path: `app/src/main/res/layout/${cleanName}`, language: 'xml' };
  }

  // Kotlin / Java: respect explicit package declaration if present
  const pkgMatch = content.match(/^\s*package\s+([a-zA-Z][a-zA-Z0-9_.]*)\s*;?/m);
  const targetPkg = pkgMatch ? pkgMatch[1] : projectPackageName;
  const pkgDir = targetPkg.replace(/\./g, '/');
  return {
    path: `app/src/main/java/${pkgDir}/${cleanName}`,
    language,
  };
}

/**
 * Checks if uploaded text is an exported Android Compiler JSON project bundle.
 */
export function parseProjectImportBundle(
  fileName: string,
  rawText: string
): {
  appName: string;
  packageName: string;
  files: ProjectFile[];
} | null {
  if (!fileName.toLowerCase().endsWith('.json')) return null;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.files) || parsed.files.length === 0) {
      return null;
    }
    const validFiles: ProjectFile[] = parsed.files
      .filter(
        (f: unknown): f is { path: string; content: string; language?: FileLanguage } =>
          typeof f === 'object' &&
          f !== null &&
          typeof (f as { path?: unknown }).path === 'string' &&
          typeof (f as { content?: unknown }).content === 'string'
      )
      .map((f: { path: string; content: string; language?: FileLanguage }) => ({
        path: f.path,
        content: f.content,
        language: f.language ?? detectFileLanguage(f.path),
      }));
    if (validFiles.length === 0) return null;
    return {
      appName: typeof parsed.appName === 'string' && parsed.appName.trim() ? parsed.appName.trim() : 'ImportedApp',
      packageName:
        typeof parsed.packageName === 'string' && parsed.packageName.trim()
          ? parsed.packageName.trim()
          : 'com.example.imported',
      files: validFiles,
    };
  } catch {
    return null;
  }
}

/**
 * Merges imported files into an existing project file list, replacing matching paths cleanly.
 */
export function mergeImportedFiles(
  existing: ProjectFile[],
  incoming: ProjectFile[]
): ProjectFile[] {
  const next = [...existing];
  for (const file of incoming) {
    const idx = next.findIndex((f) => f.path.toLowerCase() === file.path.toLowerCase());
    if (idx >= 0) {
      next[idx] = file;
    } else {
      next.push(file);
    }
  }
  return next;
}
