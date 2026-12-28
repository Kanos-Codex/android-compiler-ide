import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  isValidPackageName,
  PROJECT_TEMPLATES,
} from '../compiler/templates';
import { TemplateId, TemplateLanguage } from '../compiler/types';

interface TemplateModalProps {
  isOpen: boolean;
  activeTemplateId: TemplateId;
  onClose: () => void;
  onGenerate: (config: {
    templateId: TemplateId;
    appName: string;
    packageName: string;
    language: TemplateLanguage;
  }) => void;
}

const TemplateWireframe: React.FC<{ id: TemplateId }> = ({ id }) => {
  if (id === 'empty-activity') {
    return (
      <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
        <rect x="34" y="6" width="52" height="72" rx="7" fill="var(--surface-panel)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <rect x="44" y="20" width="32" height="5" rx="2" fill="var(--text-muted)" opacity="0.55" />
        <rect x="48" y="29" width="24" height="3" rx="1.5" fill="var(--text-muted)" opacity="0.3" />
        <rect x="49" y="39" width="22" height="9" rx="2" fill="var(--accent-primary)" opacity="0.85" />
        <rect x="41" y="54" width="38" height="7" rx="2" fill="var(--accent-primary)" opacity="0.28" />
        <rect x="41" y="64" width="38" height="6" rx="2" fill="var(--border-strong)" opacity="0.65" />
      </svg>
    );
  }
  if (id === 'bottom-navigation') {
    return (
      <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
        <rect x="34" y="6" width="52" height="72" rx="7" fill="var(--surface-panel)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <rect x="41" y="15" width="24" height="5" rx="2" fill="var(--text-muted)" opacity="0.65" />
        <rect x="41" y="24" width="38" height="14" rx="2" fill="var(--accent-active)" opacity="0.2" />
        <rect x="41" y="42" width="38" height="3" rx="1.5" fill="var(--text-muted)" opacity="0.3" />
        <rect x="41" y="48" width="28" height="3" rx="1.5" fill="var(--text-muted)" opacity="0.25" />
        <line x1="35" y1="63" x2="85" y2="63" stroke="var(--border-strong)" strokeWidth="1" />
        <circle cx="45" cy="70" r="3" fill="var(--accent-primary)" />
        <circle cx="60" cy="70" r="2.5" fill="var(--text-muted)" opacity="0.4" />
        <circle cx="75" cy="70" r="2.5" fill="var(--text-muted)" opacity="0.4" />
      </svg>
    );
  }
  if (id === 'master-detail') {
    return (
      <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
        <rect x="18" y="8" width="38" height="68" rx="6" fill="var(--surface-panel)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <rect x="23" y="16" width="28" height="8" rx="2" fill="var(--accent-active)" opacity="0.25" />
        <rect x="23" y="28" width="28" height="8" rx="2" fill="var(--border-strong)" opacity="0.5" />
        <rect x="23" y="40" width="28" height="8" rx="2" fill="var(--border-strong)" opacity="0.5" />
        <rect x="23" y="52" width="28" height="8" rx="2" fill="var(--border-strong)" opacity="0.5" />
        <path d="M59 42 H63" stroke="var(--accent-primary)" strokeWidth="1.5" />
        <rect x="66" y="8" width="38" height="68" rx="6" fill="var(--surface-panel)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <rect x="72" y="17" width="22" height="5" rx="2" fill="var(--accent-primary)" opacity="0.7" />
        <rect x="72" y="26" width="26" height="3" rx="1.5" fill="var(--text-muted)" opacity="0.35" />
        <rect x="72" y="32" width="24" height="3" rx="1.5" fill="var(--text-muted)" opacity="0.3" />
        <rect x="72" y="38" width="26" height="3" rx="1.5" fill="var(--text-muted)" opacity="0.25" />
        <rect x="72" y="58" width="20" height="7" rx="2" fill="var(--accent-primary)" opacity="0.35" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 84" className="w-full h-full" aria-hidden="true">
      <rect x="18" y="12" width="84" height="60" rx="6" fill="var(--surface-panel)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <rect x="26" y="24" width="36" height="4" rx="1.5" fill="var(--text-muted)" opacity="0.45" />
      <rect x="26" y="35" width="26" height="4" rx="1.5" fill="var(--text-muted)" opacity="0.35" />
      <path d="M26 42 Q29 40 32 42 T38 42 T44 42 T50 42" fill="none" stroke="var(--diag-error)" strokeWidth="1.5" />
      <rect x="26" y="49" width="44" height="4" rx="1.5" fill="var(--text-muted)" opacity="0.35" />
      <path d="M26 56 Q29 54 32 56 T38 56 T44 56 T50 56" fill="none" stroke="var(--diag-warning)" strokeWidth="1.5" />
      <rect x="64" y="22" width="30" height="16" rx="3" fill="var(--diag-error)" opacity="0.16" stroke="var(--diag-error)" strokeWidth="1" />
    </svg>
  );
};

export const TemplateModal: React.FC<TemplateModalProps> = ({
  isOpen,
  activeTemplateId,
  onClose,
  onGenerate,
}) => {
  const [selectedId, setSelectedId] = useState<TemplateId>(activeTemplateId);
  const [appName, setAppName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [language, setLanguage] = useState<TemplateLanguage>('kotlin');
  const [pkgError, setPkgError] = useState('');

  const selectedTemplate =
    PROJECT_TEMPLATES.find((t) => t.id === selectedId) ?? PROJECT_TEMPLATES[0];

  useEffect(() => {
    if (!isOpen) return;
    const t =
      PROJECT_TEMPLATES.find((item) => item.id === activeTemplateId) ??
      PROJECT_TEMPLATES[0];
    setSelectedId(t.id);
    setAppName(t.defaultAppName);
    setPackageName(t.defaultPackage);
    setLanguage(t.defaultLanguage);
    setPkgError('');
  }, [isOpen, activeTemplateId]);

  const handleSelectTemplate = (id: TemplateId) => {
    const t = PROJECT_TEMPLATES.find((item) => item.id === id);
    if (!t) return;
    setSelectedId(t.id);
    setAppName(t.defaultAppName);
    setPackageName(t.defaultPackage);
    setLanguage(t.defaultLanguage);
    setPkgError('');
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPackageName(packageName)) {
      setPkgError('Enter a valid reverse-domain package (e.g. com.example.myapp).');
      return;
    }
    onGenerate({
      templateId: selectedId,
      appName: appName.trim() || selectedTemplate.defaultAppName,
      packageName: packageName.trim().toLowerCase(),
      language,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)] shrink-0">
          <div>
            <h2
              id="template-modal-title"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Project Templates
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Choose an Android app template to generate its file tree and boilerplate code.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close templates dialog"
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto">
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {PROJECT_TEMPLATES.map((tpl) => {
              const isSelected = tpl.id === selectedId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer flex flex-col gap-3 ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/5'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="h-24 rounded-md bg-[var(--surface-canvas)] border border-[var(--border-hairline)] p-2 flex items-center justify-center">
                    <TemplateWireframe id={tpl.id} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {tpl.name}
                      </span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {tpl.category} · {tpl.fileCount} files · API {tpl.minSdk}+
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-0.5">
                      {tpl.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Configuration row */}
          <div className="px-5 py-4 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                App Name
              </span>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                required
                className="px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-active)]"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Package Name
              </span>
              <input
                type="text"
                value={packageName}
                onChange={(e) => {
                  setPackageName(e.target.value);
                  setPkgError('');
                }}
                required
                className="px-3 py-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-editor)] text-[var(--text-primary)] font-mono-code outline-none focus:border-[var(--accent-active)]"
              />
              {pkgError && (
                <span className="text-[11px] text-[var(--diag-error)]">
                  {pkgError}
                </span>
              )}
            </label>

            <div className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Language
              </span>
              <div className="flex items-center gap-1 p-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
                {(['kotlin', 'java'] as const).map((lang) => {
                  const allowed =
                    selectedTemplate.supportedLanguages.includes(lang);
                  const active = language === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      disabled={!allowed}
                      onClick={() => setLanguage(lang)}
                      className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${
                        !allowed
                          ? 'opacity-40 cursor-not-allowed text-[var(--text-muted)]'
                          : active
                            ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-sm cursor-pointer'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'
                      }`}
                    >
                      {lang === 'kotlin' ? 'Kotlin' : 'Java'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--surface-panel)]">
            <span className="text-xs text-[var(--text-muted)]">
              Replacing current workspace files with {selectedTemplate.name}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-medium rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white transition-colors cursor-pointer"
              >
                Generate Project
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
