import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  Layers,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { searchProject } from '../compiler/search';
import { Diagnostic, ProjectFile } from '../compiler/types';

interface FileExplorerProps {
  appName: string;
  packageName: string;
  files: ProjectFile[];
  activeFilePath: string;
  diagnosticsByFile: Record<string, Diagnostic[]>;
  onSelectFile: (path: string) => void;
  onCreateFile: (path: string) => void;
  onRenameFile: (oldPath: string, newPath: string) => void;
  onDeleteFile: (path: string) => void;
  onJumpToMatch: (filePath: string, line: number, column: number, length: number) => void;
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
  onRenameFile,
  onDeleteFile,
  onJumpToMatch,
  onOpenTemplates,
  onRequestUpload,
  onDropFiles,
}) => {
  const [sidebarMode, setSidebarMode] = useState<'files' | 'search'>('files');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCaseSensitive, setSearchCaseSensitive] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [isAdding, setIsAdding] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileType, setNewFileType] = useState<'kt' | 'java' | 'xml'>('kt');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [createError, setCreateError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const tree = useMemo(() => buildTree(files), [files]);
  const searchGroups = useMemo(() => {
    if (sidebarMode !== 'search' || !searchQuery.trim()) return [];
    return searchProject(files, searchQuery, { caseSensitive: searchCaseSensitive });
  }, [sidebarMode, files, searchQuery, searchCaseSensitive]);
  const totalSearchMatches = useMemo(
    () => searchGroups.reduce((acc, g) => acc + g.matches.length, 0),
    [searchGroups]
  );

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
    const canRename =
      !node.path.endsWith('AndroidManifest.xml') &&
      !node.path.endsWith('build.gradle.kts');
    const canDelete = files.length > 1 && canRename;

    if (renamingPath === node.path) {
      const submitRename = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = renameValue.trim();
        const origExt = node.name.includes('.') ? node.name.slice(node.name.lastIndexOf('.')) : '';
        const finalName = trimmed.includes('.') ? trimmed : `${trimmed}${origExt}`;
        if (!trimmed || !/^[A-Za-z0-9_.-]+$/.test(finalName)) {
          setRenameError('Enter a valid file name.');
          return;
        }
        const dir = node.path.slice(0, node.path.lastIndexOf('/'));
        const nextPath = `${dir}/${finalName}`;
        if (nextPath !== node.path && files.some((f) => f.path.toLowerCase() === nextPath.toLowerCase())) {
          setRenameError('Name already exists.');
          return;
        }
        if (nextPath !== node.path) {
          onRenameFile(node.path, nextPath);
        }
        setRenamingPath(null);
        setRenameError('');
      };

      return (
        <form
          key={node.path}
          onSubmit={submitRename}
          className="px-2 py-1 space-y-1 bg-[var(--surface-elevated)] rounded-sm"
          style={{ paddingLeft: `${12 + depth * 9}px` }}
        >
          <input
            type="text"
            autoFocus
            value={renameValue}
            onChange={(e) => {
              setRenameValue(e.target.value);
              setRenameError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setRenamingPath(null);
                setRenameError('');
              }
            }}
            onBlur={() => {
              setRenamingPath(null);
              setRenameError('');
            }}
            aria-label={`Rename ${node.name}`}
            className="w-full px-1.5 py-0.5 text-[12px] font-mono-code rounded border border-[var(--accent-primary)] bg-[var(--surface-editor)] text-[var(--text-primary)] outline-none"
          />
          {renameError && (
            <p className="text-[10px] text-[var(--diag-error)]">{renameError}</p>
          )}
        </form>
      );
    }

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

        <div className="flex items-center gap-1 shrink-0">
          {errCount > 0 && (
            <span className="font-mono-code text-[11px] font-medium text-[var(--diag-error)] tabular-nums">
              {errCount}
            </span>
          )}
          {errCount === 0 && warnCount > 0 && (
            <span className="font-mono-code text-[11px] font-medium text-[var(--diag-warning)] tabular-nums">
              {warnCount}
            </span>
          )}
          {canRename && (
            <button
              type="button"
              onClick={() => {
                setRenamingPath(node.path);
                setRenameValue(node.name);
                setRenameError('');
              }}
              aria-label={`Rename ${node.name}`}
              title={`Rename ${node.name}`}
              className="p-0.5 rounded opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-opacity cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
            </button>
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

      {/* Files / Search mode switch */}
      <div className="flex items-center border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] px-2 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setSidebarMode('files')}
          className={`flex-1 py-1.5 text-[11px] font-medium border-b-2 transition-colors cursor-pointer ${
            sidebarMode === 'files'
              ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Files
        </button>
        <button
          type="button"
          onClick={() => setSidebarMode('search')}
          className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium border-b-2 transition-colors cursor-pointer ${
            sidebarMode === 'search'
              ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Search className="w-3 h-3" />
          Search
        </button>
      </div>

      {sidebarMode === 'files' && isAdding && (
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

      {sidebarMode === 'files' ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5">
          {tree.map((node) => renderNode(node, 0))}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="p-2 border-b border-[var(--border-hairline)] space-y-1.5">
            <div className="flex items-center gap-1">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across project..."
                aria-label="Search across all project files"
                className="flex-1 min-w-0 px-2 py-1 text-[12px] font-mono-code rounded border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => setSearchCaseSensitive((v) => !v)}
                aria-pressed={searchCaseSensitive}
                title="Match case"
                className={`px-1.5 py-1 rounded font-mono-code text-[11px] border cursor-pointer shrink-0 ${
                  searchCaseSensitive
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Aa
              </button>
            </div>
            {searchQuery.trim() && (
              <div className="text-[11px] text-[var(--text-muted)] font-mono-code tabular-nums">
                {totalSearchMatches} {totalSearchMatches === 1 ? 'result' : 'results'} in{' '}
                {searchGroups.length} {searchGroups.length === 1 ? 'file' : 'files'}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-2">
            {!searchQuery.trim() ? (
              <p className="px-2 py-3 text-[11px] text-[var(--text-muted)] leading-relaxed">
                Search for class names, resource IDs, strings, or attributes across every file in your project.
              </p>
            ) : searchGroups.length === 0 ? (
              <p className="px-2 py-3 text-[11px] text-[var(--text-muted)]">
                No matches found for &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              searchGroups.map((group) => {
                const name = group.filePath.split('/').pop() ?? group.filePath;
                return (
                  <div key={group.filePath} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      <span className="truncate">{name}</span>
                      <span className="font-mono-code text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                        {group.matches.length}
                      </span>
                    </div>
                    {group.matches.slice(0, 20).map((m, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          onJumpToMatch(
                            group.filePath,
                            m.line,
                            m.column,
                            m.end - m.start
                          )
                        }
                        className="w-full text-left px-2 py-1 rounded-sm hover:bg-[var(--surface-hover)] text-[11px] flex items-baseline gap-2 cursor-pointer"
                      >
                        <span className="font-mono-code text-[10px] text-[var(--text-muted)] tabular-nums shrink-0 w-6 text-right">
                          {m.line}
                        </span>
                        <span className="font-mono-code text-[var(--text-secondary)] truncate">
                          {m.lineText.trim()}
                        </span>
                      </button>
                    ))}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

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
