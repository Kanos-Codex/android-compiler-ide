import React, { useEffect, useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';
import { inferLanguageFromContent } from '../compiler/importer';

interface PasteCodeModalProps {
  isOpen: boolean;
  activeFileName: string;
  onClose: () => void;
  onApply: (mode: 'replace' | 'insert' | 'new-file', code: string, fileName?: string) => void;
}

export const PasteCodeModal: React.FC<PasteCodeModalProps> = ({
  isOpen,
  activeFileName,
  onClose,
  onApply,
}) => {
  const [mode, setMode] = useState<'replace' | 'insert' | 'new-file'>('replace');
  const [code, setCode] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setCode('');
    setFileName('');
    setError('');
    setMode('replace');
  }, [isOpen]);

  if (!isOpen) return null;

  const detectedLang = code.trim()
    ? inferLanguageFromContent(fileName || activeFileName, code)
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Paste some Kotlin, Java, XML, or Gradle code first.');
      return;
    }
    if (mode === 'new-file') {
      const cleaned = fileName.trim();
      if (!cleaned) {
        setError('Enter a filename such as SettingsActivity.kt or activity_profile.xml.');
        return;
      }
      onApply('new-file', code, cleaned);
    } else {
      onApply(mode, code);
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-xl border border-[var(--border-strong)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2
              id="paste-modal-title"
              className="text-sm font-semibold text-[var(--text-primary)]"
            >
              Paste Code
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paste dialog"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 space-y-3 flex-1 min-h-0 overflow-y-auto">
            <div className="flex items-center gap-1 p-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-xs">
              {(
                [
                  { id: 'replace' as const, label: `Replace ${activeFileName}` },
                  { id: 'insert' as const, label: 'Insert at cursor' },
                  { id: 'new-file' as const, label: 'New file' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMode(opt.id);
                    setError('');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded font-medium transition-colors truncate cursor-pointer ${
                    mode === opt.id
                      ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {mode === 'new-file' && (
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Filename
                </span>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => {
                    setFileName(e.target.value);
                    setError('');
                  }}
                  placeholder="ProfileActivity.kt or activity_profile.xml"
                  aria-label="Filename for pasted code"
                  className="px-2.5 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] font-mono-code outline-none focus:border-[var(--accent-active)]"
                />
              </label>
            )}

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--text-secondary)]">
                  Code
                </span>
                {detectedLang && (
                  <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                    Detected: {detectedLang}
                  </span>
                )}
              </div>
              <textarea
                autoFocus
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError('');
                }}
                placeholder="Paste Kotlin, Java, XML, or Gradle code here..."
                aria-label="Pasted source code"
                rows={10}
                spellCheck={false}
                className="w-full p-3 rounded-md border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] font-mono-code text-xs leading-relaxed outline-none focus:border-[var(--accent-active)] resize-y"
              />
            </label>

            {error && (
              <p className="text-xs text-[var(--diag-error)]">{error}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)]">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white cursor-pointer"
            >
              {mode === 'replace'
                ? 'Replace File'
                : mode === 'insert'
                  ? 'Insert Code'
                  : 'Create File'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
