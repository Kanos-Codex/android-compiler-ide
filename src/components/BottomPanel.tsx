import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  BuildResult,
  Diagnostic,
  LogcatEntry,
  QuickFix,
} from '../compiler/types';

export type BottomTab = 'problems' | 'output' | 'logcat' | 'generated';

interface BottomPanelProps {
  activeTab: BottomTab;
  onSelectTab: (tab: BottomTab) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  diagnostics: Diagnostic[];
  activeFilePath: string;
  buildResult: BuildResult | null;
  logcat: LogcatEntry[];
  onClearLogcat: () => void;
  onJumpToDiagnostic: (d: Diagnostic) => void;
  onJumpToLine: (filePath: string, line: number) => void;
  onApplyQuickFix: (d: Diagnostic, fix: QuickFix) => void;
  onApplyAllFixes: (diagnostics: Diagnostic[]) => void;
}

export const BottomPanel: React.FC<BottomPanelProps> = ({
  activeTab,
  onSelectTab,
  isExpanded,
  onToggleExpand,
  diagnostics,
  activeFilePath,
  buildResult,
  logcat,
  onClearLogcat,
  onJumpToDiagnostic,
  onJumpToLine,
  onApplyQuickFix,
  onApplyAllFixes,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'error' | 'warning'>('all');
  const [scope, setScope] = useState<'all' | 'current'>('all');
  const [logQuery, setLogQuery] = useState('');

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  const filteredDiagnostics = useMemo(() => {
    return diagnostics.filter((d) => {
      if (scope === 'current' && d.filePath !== activeFilePath) return false;
      if (severityFilter !== 'all' && d.severity !== severityFilter) return false;
      return true;
    });
  }, [diagnostics, scope, severityFilter, activeFilePath]);

  const filteredFixableDiagnostics = useMemo(
    () => filteredDiagnostics.filter((d) => d.quickFixes.length > 0),
    [filteredDiagnostics]
  );

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    if (!q) return logcat;
    return logcat.filter(
      (l) =>
        l.tag.toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q) ||
        l.level.toLowerCase() === q
    );
  }, [logcat, logQuery]);

  const activeOutline = buildResult?.outlines[activeFilePath] ?? [];

  return (
    <section
      aria-label="Compiler Output and Diagnostics"
      className={`flex flex-col shrink-0 border-t border-[var(--border-hairline)] bg-[var(--surface-panel)] ${
        isExpanded ? 'h-[210px] sm:h-[225px]' : 'h-9'
      }`}
    >
      {/* Panel tab strip */}
      <div className="flex items-center justify-between px-2 h-9 shrink-0 border-b border-[var(--border-hairline)] gap-2 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0" role="tablist">
          {(
            [
              {
                id: 'problems' as const,
                label: 'Problems',
                extra:
                  errorCount + warningCount > 0 ? (
                    <span
                      className={`ml-1.5 font-mono-code text-[11px] ${
                        errorCount > 0
                          ? 'text-[var(--diag-error)]'
                          : 'text-[var(--diag-warning)]'
                      }`}
                    >
                      {errorCount + warningCount}
                    </span>
                  ) : null,
              },
              { id: 'output' as const, label: 'Build Output', extra: null },
              {
                id: 'logcat' as const,
                label: 'Logcat',
                extra:
                  logcat.length > 0 ? (
                    <span className="ml-1.5 font-mono-code text-[11px] text-[var(--text-muted)]">
                      {logcat.length}
                    </span>
                  ) : null,
              },
              { id: 'generated' as const, label: 'Generated R', extra: null },
            ]
          ).map(({ id, label, extra }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onSelectTab(id);
                  if (!isExpanded) onToggleExpand();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 h-9 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{label}</span>
                {extra}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0 pr-1">
          {activeTab === 'problems' && isExpanded && (
            <div className="hidden md:flex items-center gap-2 text-[11px]">
              {filteredFixableDiagnostics.length > 0 && (
                <button
                  type="button"
                  onClick={() => onApplyAllFixes(filteredFixableDiagnostics)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white font-medium cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-3 h-3" />
                  Fix all ({filteredFixableDiagnostics.length})
                </button>
              )}
              <div className="flex items-center gap-0.5 rounded bg-[var(--surface-canvas)] p-0.5 border border-[var(--border-hairline)]">
                {(['all', 'current'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScope(s)}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      scope === s
                        ? 'bg-[var(--surface-panel)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s === 'all' ? 'All files' : 'This file'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-0.5 rounded bg-[var(--surface-canvas)] p-0.5 border border-[var(--border-hairline)]">
                {(['all', 'error', 'warning'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSeverityFilter(f)}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      severityFilter === f
                        ? 'bg-[var(--surface-panel)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {f === 'all' ? 'All' : f === 'error' ? `Errors (${errorCount})` : `Warnings (${warningCount})`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'logcat' && isExpanded && (
            <div className="flex items-center gap-1.5">
              <input
                type="search"
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                placeholder="Filter logs..."
                aria-label="Filter logcat output"
                className="w-32 sm:w-44 px-2 py-0.5 text-[11px] rounded border border-[var(--border-hairline)] bg-[var(--surface-editor)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-active)]"
              />
              <button
                type="button"
                onClick={onClearLogcat}
                aria-label="Clear logcat"
                title="Clear logcat"
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Collapse output panel' : 'Expand output panel'}
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Body */}
      {isExpanded && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          {activeTab === 'problems' && (
            <div>
              {filteredDiagnostics.length === 0 ? (
                <div className="flex items-center gap-2 px-4 py-5 text-xs text-[var(--text-muted)]">
                  <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span>
                    No {severityFilter === 'all' ? 'problems' : `${severityFilter}s`} detected in{' '}
                    {scope === 'all' ? 'the project' : 'the current file'}.
                  </span>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)]">
                  {filteredDiagnostics.map((d) => {
                    const fileName = d.filePath.split('/').pop() ?? d.filePath;
                    const primaryFix = d.quickFixes[0];
                    return (
                      <li
                        key={d.id}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[var(--surface-hover)]/70 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onJumpToDiagnostic(d)}
                          className="flex-1 min-w-0 flex items-start sm:items-center gap-2 text-left cursor-pointer"
                        >
                          {d.severity === 'error' ? (
                            <AlertCircle className="w-3.5 h-3.5 text-[var(--diag-error)] shrink-0 mt-0.5 sm:mt-0" />
                          ) : d.severity === 'warning' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-[var(--diag-warning)] shrink-0 mt-0.5 sm:mt-0" />
                          ) : (
                            <Info className="w-3.5 h-3.5 text-[var(--diag-info)] shrink-0 mt-0.5 sm:mt-0" />
                          )}
                          <span className="text-[var(--text-primary)] truncate">
                            {d.message}
                          </span>
                          <span className="hidden lg:inline font-mono-code text-[11px] text-[var(--text-muted)] shrink-0">
                            {d.code}
                          </span>
                        </button>

                        <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
                          {primaryFix && (
                            <button
                              type="button"
                              onClick={() => onApplyQuickFix(d, primaryFix)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-strong)] hover:border-[var(--accent-primary)] text-[11px] text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Wrench className="w-3 h-3 text-[var(--accent-primary)]" />
                              Fix
                            </button>
                          )}
                          <span className="font-mono-code text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                            {fileName}:{d.line}:{d.column}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'output' && (
            <div className="p-3 font-mono-code text-xs space-y-2.5">
              {!buildResult ? (
                <p className="text-[var(--text-muted)]">
                  Click Build & Run to compile project sources and inspect pipeline output.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[var(--border-hairline)]">
                    <span
                      className={
                        buildResult.success
                          ? 'font-semibold text-[var(--accent-primary)]'
                          : 'font-semibold text-[var(--diag-error)]'
                      }
                    >
                      {buildResult.success ? 'Build succeeded' : 'Build failed'}
                    </span>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      {buildResult.timestamp}
                    </span>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {buildResult.dexStats.classCount} classes · {buildResult.dexStats.methodCount} methods · {buildResult.dexStats.resourceCount} resources
                    </span>
                  </div>
                  {buildResult.phases.map((p, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            p.status === 'failed'
                              ? 'text-[var(--diag-error)]'
                              : p.status === 'warning'
                                ? 'text-[var(--diag-warning)]'
                                : p.status === 'skipped'
                                  ? 'text-[var(--text-muted)]'
                                  : 'text-[var(--accent-primary)]'
                          }
                        >
                          [{p.status.toUpperCase()}]
                        </span>
                        <span className="text-[var(--text-primary)]">{p.phase}</span>
                      </div>
                      {p.messages.map((msg, mi) => (
                        <div key={mi} className="pl-4 text-[var(--text-secondary)]">
                          {msg}
                        </div>
                      ))}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {activeTab === 'logcat' && (
            <div className="p-2 font-mono-code text-[11px] space-y-0.5">
              {filteredLogs.length === 0 ? (
                <p className="p-2 text-[var(--text-muted)]">
                  No logs yet. Interact with the Device Preview to emit runtime events.
                </p>
              ) : (
                filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2.5 px-2 py-0.5 rounded hover:bg-[var(--surface-hover)]/60"
                  >
                    <span className="text-[var(--text-muted)] shrink-0">
                      {entry.timestamp}
                    </span>
                    <span
                      className={`w-4 shrink-0 font-semibold ${
                        entry.level === 'E'
                          ? 'text-[var(--diag-error)]'
                          : entry.level === 'W'
                            ? 'text-[var(--diag-warning)]'
                            : entry.level === 'I'
                              ? 'text-[var(--accent-primary)]'
                              : 'text-[var(--diag-info)]'
                      }`}
                    >
                      {entry.level}
                    </span>
                    <span className="text-[var(--text-secondary)] w-32 shrink-0 truncate">
                      {entry.tag}
                    </span>
                    <span className="text-[var(--text-primary)] break-all">
                      {entry.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'generated' && (
            <div className="grid grid-cols-1 md:grid-cols-3 h-full min-h-0">
              <pre className="md:col-span-2 p-3 font-mono-code text-[11px] text-[var(--text-secondary)] overflow-auto border-b md:border-b-0 md:border-r border-[var(--border-hairline)]">
                {buildResult?.generatedRFile ?? '// Run build to inspect generated R.kt'}
              </pre>
              <div className="p-3 overflow-auto">
                <div className="text-[11px] font-semibold text-[var(--text-primary)] mb-2">
                  Outline · {activeFilePath.split('/').pop()}
                </div>
                {activeOutline.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    No symbols found in active file.
                  </p>
                ) : (
                  <ul className="space-y-0.5 font-mono-code text-[11px]">
                    {activeOutline.map((item, idx) => (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => onJumpToLine(activeFilePath, item.line)}
                          className="w-full flex items-center justify-between gap-2 px-1.5 py-1 rounded-sm hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] cursor-pointer text-left"
                        >
                          <span className="truncate text-[var(--text-primary)]">
                            {item.name}
                          </span>
                          <span className="text-[var(--text-muted)] shrink-0 tabular-nums">
                            {item.kind} · L{item.line}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
