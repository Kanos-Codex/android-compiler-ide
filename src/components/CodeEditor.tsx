import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Replace,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import {
  buildLineSpans,
  tokenizeCode,
  tokenClassName,
} from '../compiler/highlighter';
import {
  findMatchesInText,
  replaceAllInText,
  replaceSingleMatch,
} from '../compiler/search';
import { Diagnostic, ProjectFile, QuickFix } from '../compiler/types';

interface CodeEditorProps {
  file: ProjectFile;
  diagnostics: Diagnostic[];
  onChangeContent: (nextContent: string) => void;
  onApplyQuickFix: (diagnostic: Diagnostic, fix: QuickFix) => void;
  onRunBuild: () => void;
  onFormatCode: () => void;
  onDropFiles: (fileList: FileList) => void;
  jumpTarget: { line: number; column: number; length?: number; nonce: number } | null;
  insertRequest: { text: string; nonce: number } | null;
  findOpenNonce?: number;
}

const LINE_HEIGHT_PX = 22;
const FONT_SIZE_PX = 13;
const PAD_TOP_PX = 14;
const PAD_LEFT_PX = 16;

interface TooltipState {
  diagnostic: Diagnostic;
  x: number;
  y: number;
  pinned: boolean;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  file,
  diagnostics,
  onChangeContent,
  onApplyQuickFix,
  onRunBuild,
  onFormatCode,
  onDropFiles,
  jumpTarget,
  insertRequest,
  findOpenNonce,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const charWidthRef = useRef<number>(7.8);

  const [cursor, setCursor] = useState({ line: 1, column: 1, offset: 0 });
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [scrollPos, setScrollPos] = useState({ top: 0, left: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // In-file Find & Replace state
  const [findOpen, setFindOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  // Measure actual monospace glyph width once fonts settle
  useEffect(() => {
    const measure = () => {
      const span = document.createElement('span');
      span.className = 'font-mono-code';
      span.style.fontSize = `${FONT_SIZE_PX}px`;
      span.style.visibility = 'hidden';
      span.style.position = 'absolute';
      span.style.whiteSpace = 'pre';
      span.textContent = '0123456789abcdefghij';
      document.body.appendChild(span);
      const w = span.getBoundingClientRect().width / 20;
      if (w > 4 && w < 14) charWidthRef.current = w;
      document.body.removeChild(span);
    };
    measure();
    if (document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }
  }, []);

  // Reset cursor, scroll, and tooltip when switching files
  useEffect(() => {
    setTooltip(null);
    setCursor({ line: 1, column: 1, offset: 0 });
    setScrollPos({ top: 0, left: 0 });
    if (textareaRef.current) {
      textareaRef.current.scrollTop = 0;
      textareaRef.current.scrollLeft = 0;
    }
    if (mirrorRef.current) {
      mirrorRef.current.scrollTop = 0;
      mirrorRef.current.scrollLeft = 0;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = 0;
    }
  }, [file.path]);

  // Clear stale tooltip if the diagnostic disappeared after editing/quick fix
  useEffect(() => {
    if (tooltip && !diagnostics.some((d) => d.id === tooltip.diagnostic.id)) {
      setTooltip(null);
    }
  }, [diagnostics, tooltip]);

  const lines = useMemo(() => file.content.split('\n'), [file.content]);

  const lineStartOffsets = useMemo(() => {
    const offsets: number[] = [];
    let running = 0;
    for (const line of lines) {
      offsets.push(running);
      running += line.length + 1;
    }
    return offsets;
  }, [lines]);

  const tokenKinds = useMemo(
    () => tokenizeCode(file.content, file.language),
    [file.content, file.language]
  );

  const diagsByLine = useMemo(() => {
    const map = new Map<number, Diagnostic[]>();
    for (const d of diagnostics) {
      for (let ln = d.line; ln <= d.endLine; ln++) {
        const list = map.get(ln) ?? [];
        list.push(d);
        map.set(ln, list);
      }
    }
    return map;
  }, [diagnostics]);

  const findMatches = useMemo(() => {
    if (!findOpen || !findQuery) return [];
    return findMatchesInText(file.content, findQuery, { caseSensitive, wholeWord });
  }, [findOpen, findQuery, file.content, caseSensitive, wholeWord]);

  useEffect(() => {
    if (activeMatchIdx >= findMatches.length && findMatches.length > 0) {
      setActiveMatchIdx(0);
    }
  }, [findMatches.length, activeMatchIdx]);

  // Open Find bar when triggered externally (e.g., toolbar button)
  useEffect(() => {
    if (findOpenNonce && findOpenNonce > 0) {
      setFindOpen(true);
      requestAnimationFrame(() => findInputRef.current?.focus());
    }
  }, [findOpenNonce]);

  const scrollToRange = (start: number, end: number, lineIdx: number, colIdx: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(start, end);
    const requestedTop = Math.max(0, lineIdx * LINE_HEIGHT_PX - 120);
    ta.scrollTop = requestedTop;
    const actualTop = ta.scrollTop;
    if (mirrorRef.current) mirrorRef.current.scrollTop = actualTop;
    if (gutterRef.current) gutterRef.current.scrollTop = actualTop;
    setScrollPos({ top: actualTop, left: ta.scrollLeft });
    setCursor({ line: lineIdx + 1, column: colIdx + 1, offset: start });
  };

  const navigateMatch = (direction: 1 | -1) => {
    if (findMatches.length === 0) return;
    const nextIdx = (activeMatchIdx + direction + findMatches.length) % findMatches.length;
    setActiveMatchIdx(nextIdx);
    const match = findMatches[nextIdx];
    scrollToRange(match.start, match.end, match.line - 1, match.column - 1);
  };

  const handleReplaceCurrent = () => {
    if (findMatches.length === 0) return;
    const idx = Math.min(activeMatchIdx, findMatches.length - 1);
    const match = findMatches[idx];
    const nextContent = replaceSingleMatch(file.content, match, replaceText);
    onChangeContent(nextContent);
    const nextPos = match.start + replaceText.length;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const result = replaceAllInText(file.content, findQuery, replaceText, {
      caseSensitive,
      wholeWord,
    });
    if (result.count > 0) {
      onChangeContent(result.content);
      setActiveMatchIdx(0);
    }
  };

  // Jump to line/col when triggered from Problems panel, Search, or Outline
  useEffect(() => {
    if (!jumpTarget || !textareaRef.current) return;
    const lnIdx = Math.max(0, Math.min(jumpTarget.line - 1, lines.length - 1));
    const colIdx = Math.max(0, jumpTarget.column - 1);
    const offset = lineStartOffsets[lnIdx] + Math.min(colIdx, lines[lnIdx].length);
    const endOffset = jumpTarget.length
      ? Math.min(file.content.length, offset + jumpTarget.length)
      : offset;
    const ta = textareaRef.current;
    ta.focus();
    ta.setSelectionRange(offset, endOffset);

    // Position the target line comfortably inside the upper half so the tooltip opens right below it
    const requestedTop = Math.max(0, lnIdx * LINE_HEIGHT_PX - 120);
    ta.scrollTop = requestedTop;
    const actualTop = ta.scrollTop;
    if (mirrorRef.current) mirrorRef.current.scrollTop = actualTop;
    if (gutterRef.current) gutterRef.current.scrollTop = actualTop;
    setScrollPos({ top: actualTop, left: ta.scrollLeft });
    setCursor({ line: lnIdx + 1, column: colIdx + 1, offset });

    const lineDiags = diagsByLine.get(jumpTarget.line);
    if (!jumpTarget.length && lineDiags && lineDiags.length > 0 && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const targetDiag =
        lineDiags.find((d) => d.column === jumpTarget.column) ?? lineDiags[0];
      const lineTopPx = lnIdx * LINE_HEIGHT_PX - actualTop + PAD_TOP_PX;
      const belowY = lineTopPx + LINE_HEIGHT_PX + 6;
      const estimatedTooltipH = 148;
      const y =
        belowY + estimatedTooltipH > rect.height - 34
          ? Math.max(8, lineTopPx - estimatedTooltipH - 6)
          : belowY;
      const x = Math.min(
        Math.max(16, colIdx * charWidthRef.current + PAD_LEFT_PX),
        Math.max(16, rect.width - 376)
      );
      setTooltip({ diagnostic: targetDiag, x, y, pinned: true });
    }
  }, [jumpTarget]);

  // Handle external paste-at-cursor requests from Paste toolbar / modal
  useEffect(() => {
    if (!insertRequest || !textareaRef.current) return;
    const ta = textareaRef.current;
    const start = ta.selectionStart ?? file.content.length;
    const end = ta.selectionEnd ?? start;
    const next =
      file.content.slice(0, start) +
      insertRequest.text +
      file.content.slice(end);
    onChangeContent(next);
    const nextPos = start + insertRequest.text.length;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
        updateCursorFromTextarea();
      }
    });
  }, [insertRequest]);

  const updateCursorFromTextarea = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const offset = ta.selectionStart ?? 0;
    let line = 1;
    let lastNl = -1;
    for (let i = 0; i < offset; i++) {
      if (file.content.charCodeAt(i) === 10) {
        line++;
        lastNl = i;
      }
    }
    setCursor({ line, column: offset - lastNl, offset });
  };

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (mirrorRef.current) {
      mirrorRef.current.scrollTop = ta.scrollTop;
      mirrorRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
    setScrollPos({ top: ta.scrollTop, left: ta.scrollLeft });
  };

  const findDiagnosticAtOffset = (offset: number, lineNum: number): Diagnostic | null => {
    const list = diagsByLine.get(lineNum);
    if (!list || list.length === 0) return null;
    const hit = list.find((d) => offset >= d.startOffset && offset <= d.endOffset);
    return hit ?? null;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    if (tooltip?.pinned) return;
    const ta = textareaRef.current;
    const container = containerRef.current;
    if (!ta || !container) return;

    const taRect = ta.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const localY = e.clientY - taRect.top + ta.scrollTop - PAD_TOP_PX;
    const localX = e.clientX - taRect.left + ta.scrollLeft - PAD_LEFT_PX;

    const lineIdx = Math.floor(localY / LINE_HEIGHT_PX);
    if (lineIdx < 0 || lineIdx >= lines.length || localX < 0) {
      scheduleHideTooltip();
      return;
    }

    const colIdx = Math.floor(localX / charWidthRef.current);
    const lineLen = lines[lineIdx].length;
    if (colIdx < 0 || colIdx > lineLen + 1) {
      scheduleHideTooltip();
      return;
    }

    const offset = lineStartOffsets[lineIdx] + Math.min(colIdx, lineLen);
    const hit = findDiagnosticAtOffset(offset, lineIdx + 1);
    if (hit) {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      const rawX = e.clientX - containerRect.left;
      const rawY =
        lineIdx * LINE_HEIGHT_PX - ta.scrollTop + PAD_TOP_PX + LINE_HEIGHT_PX + 6;
      const clampedX = Math.max(16, Math.min(rawX - 12, Math.max(16, containerRect.width - 360)));
      const clampedY =
        rawY + 140 > containerRect.height - 32 ? Math.max(8, rawY - LINE_HEIGHT_PX - 128) : rawY;
      setTooltip({ diagnostic: hit, x: clampedX, y: clampedY, pinned: false });
    } else {
      scheduleHideTooltip();
    }
  };

  const scheduleHideTooltip = () => {
    if (tooltip?.pinned) return;
    if (hideTimerRef.current) return;
    hideTimerRef.current = window.setTimeout(() => {
      setTooltip((prev) => (prev?.pinned ? prev : null));
      hideTimerRef.current = null;
    }, 220);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = textareaRef.current;
    if (!ta) return;

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRunBuild();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      const sel = file.content.slice(ta.selectionStart, ta.selectionEnd);
      if (sel && !sel.includes('\n')) setFindQuery(sel);
      setFindOpen(true);
      requestAnimationFrame(() => findInputRef.current?.focus());
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      const sel = file.content.slice(ta.selectionStart, ta.selectionEnd);
      if (sel && !sel.includes('\n')) setFindQuery(sel);
      setFindOpen(true);
      setReplaceOpen(true);
      requestAnimationFrame(() => findInputRef.current?.focus());
      return;
    }

    if (e.shiftKey && e.altKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      onFormatCode();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === '.') {
      e.preventDefault();
      const diag =
        findDiagnosticAtOffset(cursor.offset, cursor.line) ??
        diagsByLine.get(cursor.line)?.[0];
      if (diag) {
        const y = Math.max(
          12,
          (cursor.line - 1) * LINE_HEIGHT_PX - ta.scrollTop + PAD_TOP_PX + LINE_HEIGHT_PX + 6
        );
        setTooltip({ diagnostic: diag, x: 72, y, pinned: true });
      }
      return;
    }

    if (e.key === 'Escape') {
      if (tooltip) {
        e.preventDefault();
        setTooltip(null);
        return;
      }
      if (findOpen) {
        e.preventDefault();
        setFindOpen(false);
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const value = file.content;
      const next = value.slice(0, start) + '    ' + value.slice(end);
      onChangeContent(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 4;
          textareaRef.current.selectionEnd = start + 4;
          updateCursorFromTextarea();
        }
      });
    }
  };

  const openGutterTooltip = (lineNum: number, list: Diagnostic[]) => {
    const highest =
      list.find((d) => d.severity === 'error') ??
      list.find((d) => d.severity === 'warning') ??
      list[0];
    const y = Math.max(
      12,
      (lineNum - 1) * LINE_HEIGHT_PX - scrollPos.top + PAD_TOP_PX + LINE_HEIGHT_PX + 4
    );
    const maxH = containerRef.current?.getBoundingClientRect().height ?? 420;
    setTooltip({
      diagnostic: highest,
      x: 56,
      y: y + 140 > maxH - 30 ? Math.max(8, y - LINE_HEIGHT_PX - 120) : y,
      pinned: true,
    });
  };

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const cursorLineDiags = diagsByLine.get(cursor.line) ?? [];

  return (
    <div
      ref={containerRef}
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
      className={`relative flex flex-col h-full min-h-0 bg-[var(--surface-editor)] ${
        isDragging ? 'ring-2 ring-inset ring-[var(--accent-primary)]' : ''
      }`}
    >
      {isDragging && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[var(--surface-editor)]/92 backdrop-blur-[1px] pointer-events-none">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Drop Kotlin, Java, XML, or Gradle files to import
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Files are added to your project and checked for errors immediately.
          </p>
        </div>
      )}

      {/* In-file Find & Replace bar */}
      {findOpen && (
        <div
          role="search"
          aria-label="Find and replace in current file"
          className="flex flex-col gap-1.5 px-3 py-2 shrink-0 border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] text-xs"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReplaceOpen((v) => !v)}
              aria-label={replaceOpen ? 'Hide replace controls' : 'Show replace controls'}
              title="Toggle Replace"
              className={`p-1 rounded transition-colors cursor-pointer ${
                replaceOpen
                  ? 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Replace className="w-3.5 h-3.5" />
            </button>
            <div className="relative flex-1 min-w-[160px] max-w-[280px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={findInputRef}
                type="text"
                value={findQuery}
                onChange={(e) => {
                  setFindQuery(e.target.value);
                  setActiveMatchIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    navigateMatch(e.shiftKey ? -1 : 1);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setFindOpen(false);
                    textareaRef.current?.focus();
                  }
                }}
                placeholder="Find in file..."
                aria-label="Find text"
                className="w-full pl-7 pr-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] text-xs font-mono-code outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setCaseSensitive((v) => !v)}
              aria-pressed={caseSensitive}
              title="Match case"
              className={`px-1.5 py-1 rounded font-mono-code text-[11px] border cursor-pointer transition-colors ${
                caseSensitive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Aa
            </button>
            <button
              type="button"
              onClick={() => setWholeWord((v) => !v)}
              aria-pressed={wholeWord}
              title="Match whole word"
              className={`px-1.5 py-1 rounded font-mono-code text-[11px] border cursor-pointer transition-colors ${
                wholeWord
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              \b
            </button>

            <span className="font-mono-code text-[11px] text-[var(--text-muted)] tabular-nums min-w-[64px] text-center">
              {findQuery
                ? findMatches.length > 0
                  ? `${Math.min(activeMatchIdx + 1, findMatches.length)} of ${findMatches.length}`
                  : 'No matches'
                : '—'}
            </span>

            <button
              type="button"
              onClick={() => navigateMatch(-1)}
              disabled={findMatches.length === 0}
              aria-label="Previous match"
              title="Previous match (Shift+Enter)"
              className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigateMatch(1)}
              disabled={findMatches.length === 0}
              aria-label="Next match"
              title="Next match (Enter)"
              className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFindOpen(false);
                textareaRef.current?.focus();
              }}
              aria-label="Close find bar"
              className="p-1 ml-auto rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {replaceOpen && (
            <div className="flex flex-wrap items-center gap-1.5 pl-7">
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleReplaceCurrent();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setFindOpen(false);
                    textareaRef.current?.focus();
                  }
                }}
                placeholder="Replace with..."
                aria-label="Replace text"
                className="flex-1 min-w-[160px] max-w-[280px] px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] text-xs font-mono-code outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={handleReplaceCurrent}
                disabled={findMatches.length === 0}
                className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:border-[var(--accent-primary)] text-[11px] font-medium text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={handleReplaceAll}
                disabled={findMatches.length === 0}
                className="px-2.5 py-1 rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[11px] font-medium text-white disabled:opacity-40 cursor-pointer"
              >
                Replace All
              </button>
            </div>
          )}
        </div>
      )}
      {/* Main editing area */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Line number + inline diagnostic gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-14 shrink-0 overflow-hidden select-none border-r border-[var(--border-hairline)] bg-[var(--surface-panel)] font-mono-code text-right"
          style={{
            paddingTop: `${PAD_TOP_PX}px`,
            paddingBottom: '48px',
            fontSize: `${FONT_SIZE_PX - 1}px`,
            lineHeight: `${LINE_HEIGHT_PX}px`,
          }}
        >
          {lines.map((_, idx) => {
            const lineNum = idx + 1;
            const list = diagsByLine.get(lineNum);
            const hasErr = list?.some((d) => d.severity === 'error');
            const hasWarn = !hasErr && list?.some((d) => d.severity === 'warning');
            const isActive = cursor.line === lineNum;
            return (
              <div
                key={lineNum}
                className={`relative flex items-center justify-end pr-2.5 h-[22px] ${
                  isActive
                    ? 'text-[var(--text-primary)] bg-[var(--surface-hover)]/60'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {list && list.length > 0 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => openGutterTooltip(lineNum, list)}
                    title={list[0].message}
                    className={`absolute left-1.5 flex items-center justify-center rounded-sm cursor-pointer ${
                      hasErr
                        ? 'text-[var(--diag-error)]'
                        : hasWarn
                          ? 'text-[var(--diag-warning)]'
                          : 'text-[var(--diag-info)]'
                    }`}
                    style={{ pointerEvents: 'auto' }}
                  >
                    {hasErr ? (
                      <AlertCircle className="w-3.5 h-3.5" />
                    ) : hasWarn ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Info className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                <span>{lineNum}</span>
              </div>
            );
          })}
        </div>

        {/* Synchronized mirror + transparent textarea */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <div
            ref={mirrorRef}
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden pointer-events-none font-mono-code whitespace-pre"
            style={{
              padding: `${PAD_TOP_PX}px 24px 48px ${PAD_LEFT_PX}px`,
              fontSize: `${FONT_SIZE_PX}px`,
              lineHeight: `${LINE_HEIGHT_PX}px`,
              tabSize: 4,
            }}
          >
            {lines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const lineOffset = lineStartOffsets[idx];
              const lineDiags = diagsByLine.get(lineNum) ?? [];
              const isActive = cursor.line === lineNum;
              const spans = buildLineSpans(
                file.content,
                lineOffset,
                lineText,
                tokenKinds,
                lineDiags
              );

              return (
                <div
                  key={lineNum}
                  className={`h-[22px] min-w-max ${
                    isActive ? 'bg-[var(--surface-hover)]/45 -mx-4 px-4' : ''
                  }`}
                >
                  {spans.length === 0 ? (
                    '\u200b'
                  ) : (
                    spans.map((span, sIdx) => {
                      const sqClass = span.diagnostic
                        ? span.diagnostic.severity === 'error'
                          ? 'squiggle-error'
                          : span.diagnostic.severity === 'warning'
                            ? 'squiggle-warning'
                            : 'squiggle-info'
                        : '';
                      return (
                        <span
                          key={sIdx}
                          className={`${tokenClassName(span.tokenKind)} ${sqClass}`}
                        >
                          {span.text}
                        </span>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={file.content}
            onChange={(e) => {
              onChangeContent(e.target.value);
              requestAnimationFrame(updateCursorFromTextarea);
            }}
            onScroll={handleScroll}
            onClick={updateCursorFromTextarea}
            onKeyUp={updateCursorFromTextarea}
            onKeyDown={handleKeyDown}
            onMouseMove={handleMouseMove}
            onMouseLeave={scheduleHideTooltip}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={`Code editor for ${file.path}`}
            data-testid="code-editor-textarea"
            className="absolute inset-0 w-full h-full resize-none bg-transparent text-transparent caret-[var(--text-primary)] outline-none font-mono-code whitespace-pre overflow-auto selection:bg-indigo-500/25"
            style={{
              padding: `${PAD_TOP_PX}px 24px 48px ${PAD_LEFT_PX}px`,
              fontSize: `${FONT_SIZE_PX}px`,
              lineHeight: `${LINE_HEIGHT_PX}px`,
              tabSize: 4,
            }}
          />

          {/* Floating diagnostic tooltip popover */}
          {tooltip && (
            <div
              role="tooltip"
              data-testid="diagnostic-tooltip"
              onMouseEnter={() => {
                if (hideTimerRef.current) {
                  window.clearTimeout(hideTimerRef.current);
                  hideTimerRef.current = null;
                }
              }}
              onMouseLeave={() => {
                if (!tooltip.pinned) scheduleHideTooltip();
              }}
              className="absolute z-30 w-[340px] max-w-[calc(100%-24px)] rounded-lg border border-[var(--border-strong)] bg-[var(--surface-panel)] shadow-xl p-3 text-xs"
              style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-medium">
                  {tooltip.diagnostic.severity === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--diag-error)] shrink-0" />
                  ) : tooltip.diagnostic.severity === 'warning' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--diag-warning)] shrink-0" />
                  ) : (
                    <Info className="w-3.5 h-3.5 text-[var(--diag-info)] shrink-0" />
                  )}
                  <span
                    className={
                      tooltip.diagnostic.severity === 'error'
                        ? 'text-[var(--diag-error)]'
                        : tooltip.diagnostic.severity === 'warning'
                          ? 'text-[var(--diag-warning)]'
                          : 'text-[var(--diag-info)]'
                    }
                  >
                    {tooltip.diagnostic.severity === 'error'
                      ? 'Error'
                      : tooltip.diagnostic.severity === 'warning'
                        ? 'Warning'
                        : 'Hint'}
                  </span>
                  <span className="text-[var(--text-muted)]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                    {tooltip.diagnostic.code}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTooltip(null)}
                  aria-label="Dismiss tooltip"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="mt-1.5 font-medium text-[var(--text-primary)] leading-snug">
                {tooltip.diagnostic.message}
              </p>
              <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">
                {tooltip.diagnostic.detail}
              </p>

              <div className="mt-2 pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                  Line {tooltip.diagnostic.line}, Col {tooltip.diagnostic.column}
                </span>
                {tooltip.diagnostic.quickFixes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tooltip.diagnostic.quickFixes.map((fix, fIdx) => (
                      <button
                        key={fIdx}
                        type="button"
                        onClick={() => {
                          onApplyQuickFix(tooltip.diagnostic, fix);
                          setTooltip(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Wrench className="w-3 h-3" />
                        {fix.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline contextual status strip directly under editor */}
      <div className="flex items-center justify-between gap-4 px-3 h-7 shrink-0 border-t border-[var(--border-hairline)] bg-[var(--surface-panel)] text-[11px] text-[var(--text-muted)] font-mono-code">
        <div className="flex items-center gap-2 min-w-0 truncate">
          <span className="text-[var(--text-secondary)]">
            {file.language === 'kotlin'
              ? 'Kotlin'
              : file.language === 'java'
                ? 'Java'
                : file.language === 'xml'
                  ? 'Android XML'
                  : 'Gradle KTS'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Ln {cursor.line}, Col {cursor.column}
          </span>
          {cursorLineDiags.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => openGutterTooltip(cursor.line, cursorLineDiags)}
                className="text-[var(--diag-error)] hover:underline truncate cursor-pointer"
              >
                {cursorLineDiags[0].message}
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {errorCount === 0 && warningCount === 0 ? (
            <span className="text-[var(--accent-primary)]">No problems in file</span>
          ) : (
            <div className="flex items-center gap-2">
              <span className={errorCount > 0 ? 'text-[var(--diag-error)]' : ''}>
                {errorCount} {errorCount === 1 ? 'error' : 'errors'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={warningCount > 0 ? 'text-[var(--diag-warning)]' : ''}>
                {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
              </span>
            </div>
          )}
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline">Ctrl+Enter to run</span>
        </div>
      </div>
    </div>
  );
};
