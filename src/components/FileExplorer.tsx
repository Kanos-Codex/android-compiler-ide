import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  Layers,
  Trash2,
  Upload,
} from 'lucide-react';
import { Diagnostic, ProjectFile } from '../compiler/types';

interface FileExplorerProps {
  appName: string;
  packageName: string;
  files: ProjectFile[];
  activeFilePath: string;
  diagnosticsByFile: Record<string, Diagnostic[]>;
  onSelectFile: (path: string) => void;
  onCreateFile: (path: string) => void;
  onDeleteFile: (path: string) => void;
  onOpenTemplates: () => void;
  onRequestUpload: () => void;
  onDropFiles: (fileList: FileList) => void;
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeNode[];
}

function buildTree(files: ProjectFile[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const file of files) {
    const parts = file.path.split('/');
    let current = root;
    let builtPath = '';

    parts.forEach((part, idx) => {
      builtPath = builtPath ? `${builtPath}/${part}` : part;
      const isLast = idx === parts.length - 1;
      let existing = current.find((n) => n.name === part && n.isDir === !isLast);
      if (!existing) {
        existing = {
          name: part,
          path: builtPath,
          isDir: !isLast,
          children: [],
        };
        current.push(existing);
      }
      current = existing.children;
    });
  }

  // Collapse single-child folder chains like `app/src/main` -> `app/src/main`
  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const n of nodes) {
      if (n.isDir) sortNodes(n.children);
    }
    return nodes;
  };

  return sortNodes(root);
}

function fileAccentColor(path: string): string {
  if (path.endsWith('.kt')) return 'text-violet-400';
  if (path.endsWith('.java')) return 'text-orange-400';
  if (path.endsWith('.xml')) return 'text-sky-400';
  if (path.endsWith('.gradle.kts')) return 'text-emerald-400';
  return 'text-[var(--text-muted)]';
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  appName,
  packageName,
  files,
  activeFilePath,
  diagnosticsByFile,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onOpenTemplates,
  onRequestUpload,
  onDropFiles,
}) => {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [isAdding, setIsAdding] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileType, setNewFileType] = useState<'kt' | 'java' | 'xml'>('kt');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [createError, setCreateError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const tree = useMemo(() => buildTree(files), [files]);

  const toggleDir = (path: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newFileName.trim().replace(/\.(kt|java|xml)$/i, '');
    if (!raw || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(raw)) {
      setCreateError('Use letters, numbers, or underscores.');
      return;
    }
    const pkgDir = packageName.replace(/\./g, '/');
    const path =
      newFileType === 'xml'
        ? `app/src/main/res/layout/${raw.toLowerCase()}.xml`
        : `app/src/main/java/${pkgDir}/${raw}.${newFileType}`;

    if (files.some((f) => f.path.toLowerCase() === path.toLowerCase())) {
      setCreateError('A file with that name already exists.');
      return;
    }
    onCreateFile(path);
    setNewFileName('');
    setCreateError('');
    setIsAdding(false);
  };

  const renderNode = (node: TreeNode, depth: number) => {
    if (node.isDir) {
      const isCollapsed = collapsed.has(node.path);
      // Merge single-child directory chain for clean visual nesting (like Android Studio)
      let displayName = node.name;
      let targetNode = node;
      while (
        targetNode.children.length === 1 &&
        targetNode.children[0].isDir
      ) {
        targetNode = targetNode.children[0];
        displayName = `${displayName}/${targetNode.name}`;
      }

      return (
        <div key={node.path}>
          <button
            type="button"
            onClick={() => toggleDir(node.path)}
            className="w-full flex items-center gap-1.5 py-1 pr-2 text-left text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] rounded-sm transition-colors cursor-pointer"
            style={{ paddingLeft: `${6 + depth * 9}px` }}
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
            )}
            {isCollapsed ? (
              <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
            )}
            <span className="truncate">{displayName}</span>
          </button>
          {!isCollapsed && (
            <div>
              {targetNode.children.map((child) => renderNode(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    const fileDiags = diagnosticsByFile[node.path] ?? [];
    const errCount = fileDiags.filter((d) => d.severity === 'error').length;
    const warnCount = fileDiags.filter((d) => d.severity === 'warning').length;
    const isActive = node.path === activeFilePath;
    const canDelete =
      files.length > 1 &&
      !node.path.endsWith('AndroidManifest.xml') &&
      !node.path.endsWith('build.gradle.kts');

    return (
      <div
        key={node.path}
        className={`group flex items-center justify-between gap-1 pr-1.5 rounded-sm transition-colors ${
          isActive
            ? 'bg-[var(--accent-active)]/15 text-[var(--text-primary)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectFile(node.path)}
          className="flex-1 min-w-0 flex items-center gap-1.5 py-1 text-left text-[12px] cursor-pointer"
          style={{ paddingLeft: `${12 + depth * 9}px` }}
        >
          <FileCode2
            className={`w-3.5 h-3.5 shrink-0 ${fileAccentColor(node.path)}`}
          />
          <span
            className={`truncate ${
              errCount > 0 ? 'text-[var(--diag-error)]' : ''
            }`}
          >
            {node.name}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {errCount > 0 && (
            <span className="font-mono-code text-[11px] font-medium text-[var(--diag-error)]">
              {errCount}
            </span>
          )}
          {errCount === 0 && warnCount > 0 && (
            <span className="font-mono-code text-[11px] font-medium text-[var(--diag-warning)]">
              {warnCount}
            </span>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => {
                if (confirmDelete === node.path) {
                  onDeleteFile(node.path);
                  setConfirmDelete(null);
                } else {
                  setConfirmDelete(node.path);
                  window.setTimeout(() => setConfirmDelete(null), 3000);
                }
              }}
              aria-label={
                confirmDelete === node.path
                  ? `Confirm delete ${node.name}`
                  : `Delete ${node.name}`
              }
              title={
                confirmDelete === node.path
                  ? 'Click again to delete'
                  : `Delete ${node.name}`
              }
              className={`p-0.5 rounded transition-opacity cursor-pointer ${
                confirmDelete === node.path
                  ? 'opacity-100 text-[var(--diag-error)]'
                  : 'opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--diag-error)]'
              }`}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <aside
      aria-label="Project Explorer"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
      className={`relative flex flex-col h-full min-h-0 bg-[var(--surface-panel)] border-r border-[var(--border-hairline)] select-none ${
        isDragging ? 'ring-2 ring-inset ring-[var(--accent-primary)]' : ''
      }`}
    >
      <div className="flex items-center justify-between px-3 h-9 shrink-0 border-b border-[var(--border-hairline)]">
        <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
          {appName}
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onRequestUpload}
            aria-label="Upload files from device"
            title="Upload files from device"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding((v) => !v);
              setCreateError('');
            }}
            aria-label="New file"
            title="New file"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            aria-label="Switch template"
            title="New from template"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isAdding && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-2.5 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-2"
        >
          <div className="flex items-center gap-1">
            {(['kt', 'java', 'xml'] as const).map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => setNewFileType(ext)}
                className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                  newFileType === ext
                    ? 'bg-[var(--accent-active)]/20 text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                .{ext}
              </button>
            ))}
          </div>
          <input
            type="text"
            autoFocus
            value={newFileName}
            onChange={(e) => {
              setNewFileName(e.target.value);
              setCreateError('');
            }}
            placeholder={
              newFileType === 'xml' ? 'activity_settings' : 'SettingsActivity'
            }
            aria-label="New file name"
            className="w-full px-2 py-1 text-[12px] font-mono-code rounded border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-active)]"
          />
          {createError && (
            <p className="text-[11px] text-[var(--diag-error)]">{createError}</p>
          )}
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setCreateError('');
              }}
              className="px-2 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-2.5 py-1 text-[11px] font-medium rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5">
        {tree.map((node) => renderNode(node, 0))}
      </div>

      {isDragging && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-4 text-center bg-[var(--surface-panel)]/92 backdrop-blur-[1px] pointer-events-none">
          <Upload className="w-6 h-6 text-[var(--accent-primary)] mb-2" />
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Drop files to import
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            .kt, .java, .xml, .gradle.kts, or project .json
          </p>
        </div>
      )}

      <div className="px-3 py-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] font-mono-code truncate">
        {packageName}
      </div>
    </aside>
  );
};
