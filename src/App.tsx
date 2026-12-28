/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  FileDown,
  Moon,
  Play,
  Search,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeProject,
  applyQuickFix,
} from './compiler/analyzer';
import { runAndroidBuild } from './compiler/builder';
import { formatCode } from './compiler/formatter';
import {
  IMPORT_ACCEPT,
  mergeImportedFiles,
  parseProjectImportBundle,
  resolveImportedFilePath,
} from './compiler/importer';
import {
  detectFileLanguage,
  generateProjectFromTemplate,
} from './compiler/templates';
import {
  BuildResult,
  Diagnostic,
  LogcatEntry,
  ProjectFile,
  QuickFix,
  TemplateId,
  TemplateLanguage,
} from './compiler/types';
import { BottomPanel, BottomTab } from './components/BottomPanel';
import { CodeEditor } from './components/CodeEditor';
import { DevicePreview } from './components/DevicePreview';
import { FileExplorer } from './components/FileExplorer';
import { PasteCodeModal } from './components/PasteCodeModal';
import { TemplateModal } from './components/TemplateModal';

const STORAGE_KEY = 'android_compiler_workspace_v1';
const THEME_KEY = 'android_compiler_theme';

interface PersistedWorkspace {
  templateId: TemplateId;
  appName: string;
  packageName: string;
  language: TemplateLanguage;
  files: ProjectFile[];
  activeFilePath: string;
  openTabs: string[];
}

function loadInitialWorkspace(): PersistedWorkspace {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedWorkspace;
      if (Array.isArray(parsed.files) && parsed.files.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const starter = generateProjectFromTemplate('empty-activity');
  const firstFile = starter.files[0].path;
  return {
    ...starter,
    activeFilePath: firstFile,
    openTabs: [
      firstFile,
      ...starter.files
        .filter((f) => f.path.endsWith('activity_main.xml') || f.path.endsWith('strings.xml'))
        .map((f) => f.path),
    ],
  };
}

function newFileBoilerplate(path: string, packageName: string): string {
  const fileName = path.split('/').pop() ?? 'NewFile';
  const base = fileName.replace(/\.(kt|java|xml)$/i, '');
  if (path.endsWith('.xml')) {
    return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="16dp">

    <TextView
        android:id="@+id/tv_${base}"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/app_name"
        android:textSize="18sp" />

</LinearLayout>
`;
  }
  if (path.endsWith('.java')) {
    return `package ${packageName};

import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;

public class ${base} extends AppCompatActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
    }
}
`;
  }
  return `package ${packageName}

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class ${base} : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
    }
}
`;
}

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

export default function App() {
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(() =>
    loadInitialWorkspace()
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeTabRef = useRef<HTMLDivElement>(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [findOpenNonce, setFindOpenNonce] = useState(0);
  const [insertRequest, setInsertRequest] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const [bottomTab, setBottomTab] = useState<BottomTab>('problems');
  const [bottomExpanded, setBottomExpanded] = useState(true);
  const [mobilePane, setMobilePane] = useState<'files' | 'editor' | 'preview' | 'output'>('editor');
  const [jumpTarget, setJumpTarget] = useState<{
    line: number;
    column: number;
    length?: number;
    nonce: number;
  } | null>(null);
  const [activeBuildNonce, setActiveBuildNonce] = useState(0);
  const [buildResult, setBuildResult] = useState<BuildResult | null>(() =>
    runAndroidBuild(loadInitialWorkspace().files)
  );
  const [logcat, setLogcat] = useState<LogcatEntry[]>(() => [
    {
      id: 'init-1',
      timestamp: nowTime(),
      level: 'I',
      tag: 'Compiler',
      message: 'Real-time Kotlin, Java, XML, and Gradle syntax checking active.',
    },
  ]);

  // Sync `.dark` class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  // Keep newly active tab visible inside horizontally scrollable tab bar
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [workspace.activeFilePath]);

  // Real-time static analysis on every edit
  const analysis = useMemo(
    () => analyzeProject(workspace.files),
    [workspace.files]
  );

  const activeFile = useMemo(
    () =>
      workspace.files.find((f) => f.path === workspace.activeFilePath) ??
      workspace.files[0],
    [workspace.files, workspace.activeFilePath]
  );

  const activeDiagnostics = useMemo(
    () => analysis.byFile[activeFile.path] ?? [],
    [analysis.byFile, activeFile.path]
  );

  const emitLog = useCallback(
    (level: 'D' | 'I' | 'W' | 'E', tag: string, message: string) => {
      setLogcat((prev) => [
        ...prev.slice(-199),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTime(),
          level,
          tag,
          message,
        },
      ]);
    },
    []
  );

  const handleSelectFile = useCallback((path: string) => {
    setWorkspace((prev) => ({
      ...prev,
      activeFilePath: path,
      openTabs: prev.openTabs.includes(path)
        ? prev.openTabs
        : [...prev.openTabs, path],
    }));
    setMobilePane('editor');
  }, []);

  const handleCloseTab = useCallback((path: string) => {
    setWorkspace((prev) => {
      const nextTabs = prev.openTabs.filter((t) => t !== path);
      if (nextTabs.length === 0) {
        return prev;
      }
      const nextActive =
        prev.activeFilePath === path ? nextTabs[nextTabs.length - 1] : prev.activeFilePath;
      return {
        ...prev,
        openTabs: nextTabs,
        activeFilePath: nextActive,
      };
    });
  }, []);

  const handleChangeContent = useCallback(
    (nextContent: string) => {
      setWorkspace((prev) => ({
        ...prev,
        files: prev.files.map((f) =>
          f.path === prev.activeFilePath ? { ...f, content: nextContent } : f
        ),
      }));
    },
    []
  );

  const handleCreateFile = useCallback(
    (path: string) => {
      setWorkspace((prev) => {
        const nextFile: ProjectFile = {
          path,
          language: detectFileLanguage(path),
          content: newFileBoilerplate(path, prev.packageName),
        };
        return {
          ...prev,
          files: [...prev.files, nextFile],
          activeFilePath: path,
          openTabs: [...prev.openTabs, path],
        };
      });
      setMobilePane('editor');
      emitLog('I', 'Project', `Created ${path.split('/').pop()}`);
    },
    [emitLog]
  );

  const handleRenameFile = useCallback(
    (oldPath: string, newPath: string) => {
      setWorkspace((prev) => {
        const nextFiles = prev.files.map((f) =>
          f.path === oldPath
            ? { ...f, path: newPath, language: detectFileLanguage(newPath) }
            : f
        );
        const nextTabs = prev.openTabs.map((t) => (t === oldPath ? newPath : t));
        return {
          ...prev,
          files: nextFiles,
          openTabs: nextTabs,
          activeFilePath: prev.activeFilePath === oldPath ? newPath : prev.activeFilePath,
        };
      });
      emitLog(
        'I',
        'Project',
        `Renamed ${oldPath.split('/').pop()} → ${newPath.split('/').pop()}`
      );
    },
    [emitLog]
  );

  const handleDeleteFile = useCallback(
    (path: string) => {
      setWorkspace((prev) => {
        const nextFiles = prev.files.filter((f) => f.path !== path);
        if (nextFiles.length === 0) return prev;
        const nextTabs = prev.openTabs.filter((t) => t !== path);
        const finalTabs = nextTabs.length > 0 ? nextTabs : [nextFiles[0].path];
        return {
          ...prev,
          files: nextFiles,
          openTabs: finalTabs,
          activeFilePath:
            prev.activeFilePath === path ? finalTabs[0] : prev.activeFilePath,
        };
      });
      emitLog('W', 'Project', `Deleted ${path.split('/').pop()}`);
    },
    [emitLog]
  );

  const handleGenerateTemplate = useCallback(
    (config: {
      templateId: TemplateId;
      appName: string;
      packageName: string;
      language: TemplateLanguage;
    }) => {
      const generated = generateProjectFromTemplate(config.templateId, config);
      const firstFile = generated.files[0].path;
      const defaultTabs = [
        firstFile,
        ...generated.files
          .filter(
            (f) =>
              f.path.endsWith('activity_main.xml') ||
              f.path.endsWith('activity_item_list.xml') ||
              f.path.endsWith('strings.xml')
          )
          .slice(0, 2)
          .map((f) => f.path),
      ];
      setWorkspace({
        ...generated,
        activeFilePath: firstFile,
        openTabs: [...new Set(defaultTabs)],
      });
      const result = runAndroidBuild(generated.files);
      setBuildResult(result);
      setActiveBuildNonce((n) => n + 1);
      setJumpTarget(null);
      setBottomTab(result.errorCount > 0 ? 'problems' : 'output');
      setBottomExpanded(true);
      setMobilePane('editor');
      emitLog(
        result.success ? 'I' : 'W',
        'Template',
        `Generated ${generated.appName} (${config.templateId}) · ${result.errorCount} error(s)`
      );
    },
    [emitLog]
  );

  const handleApplyQuickFix = useCallback(
    (diagnostic: Diagnostic, fix: QuickFix) => {
      setWorkspace((prev) => ({
        ...prev,
        files: applyQuickFix(prev.files, diagnostic.filePath, fix),
      }));
      emitLog('I', 'QuickFix', `Applied: ${fix.label}`);
    },
    [emitLog]
  );

  const handleApplyAllFixes = useCallback(
    (diags: Diagnostic[]) => {
      if (diags.length === 0) return;
      const targetSigs = new Set(
        diags.map((d) => `${d.filePath}::${d.code}::${d.message}`)
      );
      setWorkspace((prev) => {
        let nextFiles = prev.files;
        let appliedCount = 0;
        const attemptedIds = new Set<string>();
        const maxPasses = Math.min(diags.length + 5, 30);

        for (let pass = 0; pass < maxPasses; pass++) {
          const fresh = analyzeProject(nextFiles).diagnostics.find(
            (d) =>
              d.quickFixes.length > 0 &&
              targetSigs.has(`${d.filePath}::${d.code}::${d.message}`) &&
              !attemptedIds.has(`${d.filePath}::${d.code}::${d.message}::${d.line}::${d.column}`)
          );
          if (!fresh) break;
          attemptedIds.add(
            `${fresh.filePath}::${fresh.code}::${fresh.message}::${fresh.line}::${fresh.column}`
          );
          nextFiles = applyQuickFix(nextFiles, fresh.filePath, fresh.quickFixes[0]);
          appliedCount++;
        }

        if (appliedCount > 0) {
          emitLog(
            'I',
            'QuickFix',
            `Applied ${appliedCount} quick fix${appliedCount === 1 ? '' : 'es'}`
          );
        }
        return { ...prev, files: nextFiles };
      });
    },
    [emitLog]
  );

  const handleJumpToDiagnostic = useCallback((d: Diagnostic) => {
    setWorkspace((prev) => ({
      ...prev,
      activeFilePath: d.filePath,
      openTabs: prev.openTabs.includes(d.filePath)
        ? prev.openTabs
        : [...prev.openTabs, d.filePath],
    }));
    setMobilePane('editor');
    setJumpTarget({ line: d.line, column: d.column, nonce: Date.now() });
  }, []);

  const handleJumpToMatch = useCallback(
    (filePath: string, line: number, column: number, length: number) => {
      setWorkspace((prev) => ({
        ...prev,
        activeFilePath: filePath,
        openTabs: prev.openTabs.includes(filePath)
          ? prev.openTabs
          : [...prev.openTabs, filePath],
      }));
      setMobilePane('editor');
      setJumpTarget({ line, column, length, nonce: Date.now() });
    },
    []
  );

  const handleJumpToLine = useCallback((filePath: string, line: number) => {
    setWorkspace((prev) => ({
      ...prev,
      activeFilePath: filePath,
      openTabs: prev.openTabs.includes(filePath)
        ? prev.openTabs
        : [...prev.openTabs, filePath],
    }));
    setMobilePane('editor');
    setJumpTarget({ line, column: 1, nonce: Date.now() });
  }, []);

  const handleFormatCode = useCallback(() => {
    const formatted = formatCode(activeFile.content, activeFile.language);
    if (formatted !== activeFile.content) {
      handleChangeContent(formatted);
      emitLog('I', 'Format', `Formatted ${activeFile.path.split('/').pop()}`);
    } else {
      emitLog('D', 'Format', `${activeFile.path.split('/').pop()} is already formatted`);
    }
  }, [activeFile, handleChangeContent, emitLog]);

  const handleDownloadActiveFile = useCallback(() => {
    const fileName = activeFile.path.split('/').pop() ?? 'file.txt';
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    emitLog('I', 'Export', `Downloaded ${fileName}`);
  }, [activeFile, emitLog]);

  const handleRunBuild = useCallback(() => {
    const result = runAndroidBuild(workspace.files);
    setBuildResult(result);
    setActiveBuildNonce((n) => n + 1);
    setBottomTab(result.success ? 'output' : 'problems');
    setBottomExpanded(true);
    emitLog(
      result.success ? 'I' : 'E',
      'Build',
      result.success
        ? `Build succeeded (${result.dexStats.classCount} classes, ${result.dexStats.resourceCount} resources)`
        : `Build failed with ${result.errorCount} error(s)`
    );
  }, [workspace.files, emitLog]);

  const handleExportProject = useCallback(() => {
    const bundle = {
      appName: workspace.appName,
      packageName: workspace.packageName,
      templateId: workspace.templateId,
      language: workspace.language,
      exportedAt: new Date().toISOString(),
      buildSummary: buildResult
        ? {
            success: buildResult.success,
            errorCount: buildResult.errorCount,
            warningCount: buildResult.warningCount,
            dexStats: buildResult.dexStats,
          }
        : null,
      files: workspace.files,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workspace.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-android-project.json`;
    a.click();
    URL.revokeObjectURL(url);
    emitLog('I', 'Export', `Exported ${workspace.files.length} project files`);
  }, [workspace, buildResult, emitLog]);

  const handleRequestUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImportFileList = useCallback(
    async (fileList: FileList) => {
      const items = Array.from(fileList);
      if (items.length === 0) return;

      const texts = await Promise.all(
        items.map(async (f) => ({ name: f.name, content: await f.text() }))
      );

      // If user uploads an exported Android Compiler JSON bundle, restore the full project
      if (texts.length === 1) {
        const bundle = parseProjectImportBundle(texts[0].name, texts[0].content);
        if (bundle) {
          const firstPath = bundle.files[0].path;
          setWorkspace({
            templateId: 'empty-activity',
            appName: bundle.appName,
            packageName: bundle.packageName,
            language: bundle.files.some((f) => f.language === 'java') ? 'java' : 'kotlin',
            files: bundle.files,
            activeFilePath: firstPath,
            openTabs: bundle.files.slice(0, 3).map((f) => f.path),
          });
          const res = runAndroidBuild(bundle.files);
          setBuildResult(res);
          setActiveBuildNonce((n) => n + 1);
          setBottomTab(res.errorCount > 0 ? 'problems' : 'output');
          setBottomExpanded(true);
          setMobilePane('editor');
          emitLog('I', 'Import', `Restored ${bundle.appName} (${bundle.files.length} files)`);
          return;
        }
      }

      const incoming: ProjectFile[] = texts.map(({ name, content }) => {
        const resolved = resolveImportedFilePath(name, content, workspace.packageName);
        return {
          path: resolved.path,
          language: resolved.language,
          content,
        };
      });

      setWorkspace((prev) => {
        const merged = mergeImportedFiles(prev.files, incoming);
        const lastPath = incoming[incoming.length - 1].path;
        const nextTabs = [...prev.openTabs];
        for (const f of incoming) {
          if (!nextTabs.includes(f.path)) nextTabs.push(f.path);
        }
        return {
          ...prev,
          files: merged,
          openTabs: nextTabs,
          activeFilePath: lastPath,
        };
      });
      setMobilePane('editor');
      emitLog(
        'I',
        'Import',
        `Imported ${incoming.length} file${incoming.length === 1 ? '' : 's'}: ${incoming
          .map((f) => f.path.split('/').pop())
          .join(', ')}`
      );
    },
    [workspace.packageName, emitLog]
  );

  const handleCopyActiveFile = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = activeFile.content;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
    setCopiedFlash(true);
    emitLog('I', 'Editor', `Copied ${activeFile.path.split('/').pop()} to clipboard`);
    window.setTimeout(() => setCopiedFlash(false), 1600);
  }, [activeFile, emitLog]);

  const handleApplyPastedCode = useCallback(
    (mode: 'replace' | 'insert' | 'new-file', code: string, fileName?: string) => {
      if (mode === 'replace') {
        handleChangeContent(code);
        emitLog('I', 'Paste', `Replaced contents of ${activeFile.path.split('/').pop()}`);
      } else if (mode === 'insert') {
        setInsertRequest({ text: code, nonce: Date.now() });
        emitLog('I', 'Paste', `Inserted pasted code at cursor`);
      } else if (mode === 'new-file' && fileName) {
        const resolved = resolveImportedFilePath(fileName, code, workspace.packageName);
        setWorkspace((prev) => {
          const nextFile: ProjectFile = {
            path: resolved.path,
            language: resolved.language,
            content: code,
          };
          const merged = mergeImportedFiles(prev.files, [nextFile]);
          const nextTabs = prev.openTabs.includes(resolved.path)
            ? prev.openTabs
            : [...prev.openTabs, resolved.path];
          return {
            ...prev,
            files: merged,
            openTabs: nextTabs,
            activeFilePath: resolved.path,
          };
        });
        setMobilePane('editor');
        emitLog('I', 'Paste', `Created ${resolved.path.split('/').pop()} from pasted code`);
      }
    },
    [activeFile.path, handleChangeContent, workspace.packageName, emitLog]
  );

  const totalErrors = analysis.diagnostics.filter((d) => d.severity === 'error').length;

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="flex items-center justify-between gap-4 sm:gap-8 px-4 h-12 shrink-0 border-b border-[var(--border-hairline)] bg-[var(--surface-panel)]">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="text-[15px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
          Android Compiler
        </div>

        {/* Zone 2: Clean single-line utility links */}
        <nav
          aria-label="Workspace actions"
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)]"
        >
          <button
            type="button"
            onClick={() => setIsTemplateModalOpen(true)}
            className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Templates
          </button>
          <button
            type="button"
            onClick={() =>
              handleGenerateTemplate({
                templateId: 'error-demo',
                appName: 'DebugSandbox',
                packageName: 'com.example.debugdemo',
                language: 'kotlin',
              })
            }
            className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Error Demo
          </button>
          <button
            type="button"
            onClick={handleExportProject}
            className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                Dark
              </>
            )}
          </button>
        </nav>

        {/* Zone 3: Primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsTemplateModalOpen(true)}
            className="md:hidden px-2.5 py-1.5 text-xs font-medium rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Templates
          </button>
          <button
            type="button"
            onClick={handleRunBuild}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Build & Run
          </button>
        </div>
      </header>

      {/* Mobile pane selector (only on < lg viewports) */}
      <div className="flex lg:hidden items-center border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] px-2 shrink-0">
        {(
          [
            { id: 'files' as const, label: 'Files' },
            { id: 'editor' as const, label: 'Editor' },
            { id: 'preview' as const, label: 'Preview' },
            {
              id: 'output' as const,
              label: totalErrors > 0 ? `Issues (${totalErrors})` : 'Output',
            },
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              mobilePane === tab.id
                ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Workspace Grid */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Project Explorer */}
        <div
          className={`${
            mobilePane === 'files' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[264px] shrink-0 min-h-0 flex-col`}
        >
          <FileExplorer
            appName={workspace.appName}
            packageName={workspace.packageName}
            files={workspace.files}
            activeFilePath={activeFile.path}
            diagnosticsByFile={analysis.byFile}
            onSelectFile={handleSelectFile}
            onCreateFile={handleCreateFile}
            onRenameFile={handleRenameFile}
            onDeleteFile={handleDeleteFile}
            onJumpToMatch={handleJumpToMatch}
            onOpenTemplates={() => setIsTemplateModalOpen(true)}
            onRequestUpload={handleRequestUpload}
            onDropFiles={handleImportFileList}
          />
        </div>

        {/* Center Editor Column + Bottom Panel */}
        <main
          className={`${
            mobilePane === 'editor' || mobilePane === 'output'
              ? 'flex'
              : 'hidden'
          } lg:flex flex-1 min-w-0 min-h-0 flex-col`}
        >
          {/* Open file tabs + Copy / Paste / Import controls */}
          <div
            className={`${
              mobilePane === 'output' ? 'hidden lg:flex' : 'flex'
            } items-center justify-between h-9 shrink-0 border-b border-[var(--border-hairline)] bg-[var(--surface-panel)]`}
          >
            <div className="flex items-center h-9 min-w-0 overflow-x-auto">
              {workspace.openTabs.map((tabPath) => {
                const fileName = tabPath.split('/').pop() ?? tabPath;
                const isActive = tabPath === activeFile.path;
                const tabDiags = analysis.byFile[tabPath] ?? [];
                const tabErrors = tabDiags.filter((d) => d.severity === 'error').length;
                return (
                  <div
                    key={tabPath}
                    ref={isActive ? activeTabRef : undefined}
                    className={`group flex items-center gap-1.5 h-9 px-3 border-r border-[var(--border-hairline)] text-xs whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[var(--surface-editor)] text-[var(--text-primary)] border-t-2 border-t-[var(--accent-active)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectFile(tabPath)}
                      className={`cursor-pointer ${
                        tabErrors > 0 ? 'text-[var(--diag-error)]' : ''
                      }`}
                    >
                      {fileName}
                    </button>
                    {tabErrors > 0 && (
                      <span className="font-mono-code text-[10px] text-[var(--diag-error)]">
                        {tabErrors}
                      </span>
                    )}
                    {workspace.openTabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleCloseTab(tabPath)}
                        aria-label={`Close ${fileName}`}
                        className="opacity-60 hover:opacity-100 p-0.5 rounded cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-0.5 px-2 shrink-0 border-l border-[var(--border-hairline)] h-9">
              <button
                type="button"
                onClick={() => setFindOpenNonce((n) => n + 1)}
                aria-label="Find and replace in file"
                title="Find & Replace (Ctrl+F)"
                className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFormatCode}
                aria-label="Format code"
                title="Format code (Shift+Alt+F)"
                className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDownloadActiveFile}
                aria-label="Download active file"
                title="Download current file"
                className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-[var(--border-hairline)] mx-1" aria-hidden="true" />
              <button
                type="button"
                onClick={handleRequestUpload}
                aria-label="Import file from device"
                title="Import files from device"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span className="hidden xl:inline">Import</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPasteModalOpen(true)}
                aria-label="Paste code into editor"
                title="Paste code"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <ClipboardPaste className="w-3 h-3" />
                <span className="hidden xl:inline">Paste</span>
              </button>
              <button
                type="button"
                onClick={handleCopyActiveFile}
                aria-label="Copy file contents"
                title="Copy file contents"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedFlash ? (
                  <>
                    <Check className="w-3 h-3 text-[var(--accent-primary)]" />
                    <span className="hidden xl:inline text-[var(--accent-primary)]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span className="hidden xl:inline">Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Code Editor */}
          <div
            className={`${
              mobilePane === 'output' ? 'hidden lg:flex' : 'flex'
            } flex-1 min-h-0 flex-col`}
          >
            <CodeEditor
              file={activeFile}
              diagnostics={activeDiagnostics}
              onChangeContent={handleChangeContent}
              onApplyQuickFix={handleApplyQuickFix}
              onRunBuild={handleRunBuild}
              onFormatCode={handleFormatCode}
              onDropFiles={handleImportFileList}
              jumpTarget={jumpTarget}
              insertRequest={insertRequest}
              findOpenNonce={findOpenNonce}
            />
          </div>

          {/* Collapsible Bottom Diagnostics / Build Output / Logcat / R */}
          <div
            className={`${
              mobilePane === 'output' ? 'flex flex-1' : 'hidden lg:flex'
            } flex-col min-h-0`}
          >
            <BottomPanel
              activeTab={bottomTab}
              onSelectTab={setBottomTab}
              isExpanded={mobilePane === 'output' ? true : bottomExpanded}
              onToggleExpand={() => setBottomExpanded((v) => !v)}
              diagnostics={analysis.diagnostics}
              activeFilePath={activeFile.path}
              buildResult={buildResult}
              logcat={logcat}
              onClearLogcat={() => setLogcat([])}
              onJumpToDiagnostic={handleJumpToDiagnostic}
              onJumpToLine={handleJumpToLine}
              onApplyQuickFix={handleApplyQuickFix}
              onApplyAllFixes={handleApplyAllFixes}
            />
          </div>
        </main>

        {/* Right Interactive Device Preview */}
        <div
          className={`${
            mobilePane === 'preview' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[308px] shrink-0 min-h-0 flex-col`}
        >
          <DevicePreview
            templateId={workspace.templateId}
            appName={workspace.appName}
            files={workspace.files}
            resourceIndex={analysis.resourceIndex}
            buildResult={buildResult}
            activeBuildNonce={activeBuildNonce}
            onEmitLog={emitLog}
            onJumpToFirstError={() => {
              const firstErr = analysis.diagnostics.find(
                (d) => d.severity === 'error'
              );
              if (firstErr) handleJumpToDiagnostic(firstErr);
            }}
          />
        </div>
      </div>

      {/* Hidden multi-file device picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={IMPORT_ACCEPT}
        data-testid="device-file-input"
        aria-label="Upload Android source files from device"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleImportFileList(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Paste Code Modal */}
      <PasteCodeModal
        isOpen={isPasteModalOpen}
        activeFileName={activeFile.path.split('/').pop() ?? activeFile.path}
        onClose={() => setIsPasteModalOpen(false)}
        onApply={handleApplyPastedCode}
      />

      {/* Project Template Selector Modal */}
      <TemplateModal
        isOpen={isTemplateModalOpen}
        activeTemplateId={workspace.templateId}
        onClose={() => setIsTemplateModalOpen(false)}
        onGenerate={handleGenerateTemplate}
      />
    </div>
  );
}
