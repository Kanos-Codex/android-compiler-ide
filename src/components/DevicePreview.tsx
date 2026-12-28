import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  ChevronRight,
  Home,
  LayoutGrid,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { parseLayoutXml, resolveAndroidValue } from '../compiler/builder';
import { MASTER_DETAIL_ITEMS } from '../compiler/templates';
import {
  BuildResult,
  ParsedXmlNode,
  ProjectFile,
  ResourceIndex,
  TemplateId,
} from '../compiler/types';

interface DevicePreviewProps {
  templateId: TemplateId;
  appName: string;
  files: ProjectFile[];
  resourceIndex: ResourceIndex;
  buildResult: BuildResult | null;
  activeBuildNonce: number;
  onEmitLog: (level: 'D' | 'I' | 'W' | 'E', tag: string, message: string) => void;
  onJumpToFirstError: () => void;
}

export const DevicePreview: React.FC<DevicePreviewProps> = ({
  templateId,
  appName,
  files,
  resourceIndex,
  buildResult,
  activeBuildNonce,
  onEmitLog,
  onJumpToFirstError,
}) => {
  const [tapCount, setTapCount] = useState(0);
  const [activeNavTab, setActiveNavTab] = useState<'home' | 'dashboard' | 'notifications'>('home');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deviceDark, setDeviceDark] = useState(false);

  // Reset interactive preview state when switching templates
  useEffect(() => {
    setTapCount(0);
    setActiveNavTab('home');
    setSelectedItemId(null);
    setToastMsg(null);
  }, [templateId, activeBuildNonce]);

  const showToast = (message: string) => {
    setToastMsg(message);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === message ? null : prev));
    }, 2200);
  };

  const layoutFile = useMemo(() => {
    if (templateId === 'bottom-navigation') {
      const target =
        activeNavTab === 'dashboard'
          ? 'fragment_dashboard.xml'
          : activeNavTab === 'notifications'
            ? 'fragment_notifications.xml'
            : 'fragment_home.xml';
      return (
        files.find((f) => f.path.endsWith(target)) ??
        files.find((f) => f.path.endsWith('activity_main.xml'))
      );
    }
    if (templateId === 'master-detail') {
      const target = selectedItemId ? 'activity_item_detail.xml' : 'activity_item_list.xml';
      return files.find((f) => f.path.endsWith(target));
    }
    return files.find((f) => f.path.endsWith('activity_main.xml'));
  }, [files, templateId, activeNavTab, selectedItemId]);

  const parsedLayout = useMemo(() => {
    if (!layoutFile) return null;
    return parseLayoutXml(layoutFile.content);
  }, [layoutFile]);

  const resolvedAppName =
    resourceIndex.strings.get('app_name')?.value || appName;

  const parsePx = (val: string | undefined, fallback: number): number => {
    if (!val) return fallback;
    const m = val.match(/^(\d+(\.\d+)?)(dp|sp|px)$/);
    return m ? Math.min(36, Math.max(8, Number(m[1]))) : fallback;
  };

  const renderXmlNode = (node: ParsedXmlNode, key: string): React.ReactNode => {
    const id = (node.attributes['android:id'] ?? '').replace(/^@\+?id\//, '');
    const rawText = node.attributes['android:text'];
    const text = resolveAndroidValue(rawText, resourceIndex, '');
    const textColorAttr = node.attributes['android:textColor'];
    const bgAttr =
      node.attributes['android:backgroundTint'] ?? node.attributes['android:background'];
    const textSize = parsePx(node.attributes['android:textSize'], 14);
    const isBold = node.attributes['android:textStyle'] === 'bold';
    const isMatchParent = node.attributes['android:layout_width'] === 'match_parent';
    const marginTop = parsePx(node.attributes['android:layout_marginTop'], 0);
    const padding = parsePx(node.attributes['android:padding'], 0);

    const textColor = deviceDark
      ? textColorAttr === '@color/brand_primary'
        ? '#34D399'
        : textColorAttr === '@color/white'
          ? '#FFFFFF'
          : textColorAttr === '@color/text_secondary'
            ? '#94A3B8'
            : '#F1F5F9'
      : resolveAndroidValue(textColorAttr, resourceIndex, '#0F172A');

    const bgColor = resolveAndroidValue(bgAttr, resourceIndex, '');

    if (node.tag === 'LinearLayout' || node.tag === 'FrameLayout' || node.tag === 'ScrollView') {
      const vertical = node.attributes['android:orientation'] !== 'horizontal';
      const centered = (node.attributes['android:gravity'] ?? '').includes('center');
      const containerBg = deviceDark
        ? '#0F172A'
        : bgColor || '#F8FAFC';
      return (
        <div
          key={key}
          className={`flex flex-1 min-h-0 w-full ${vertical ? 'flex-col' : 'flex-row'} ${
            centered ? 'items-center justify-center text-center' : 'items-stretch'
          }`}
          style={{
            backgroundColor: containerBg,
            padding: padding ? `${Math.min(padding, 20)}px` : '16px',
          }}
        >
          {node.children.map((child, idx) => renderXmlNode(child, `${key}-${idx}`))}
        </div>
      );
    }

    if (node.tag === 'TextView') {
      let displayText = text || id || 'TextView';
      if (id === 'tv_counter' && tapCount > 0) {
        displayText = `Taps: ${tapCount}`;
      } else if (id === 'tv_detail_title' && selectedItemId) {
        const item = MASTER_DETAIL_ITEMS.find((x) => x.id === selectedItemId);
        if (item) displayText = item.title;
      } else if (id === 'tv_detail_body' && selectedItemId) {
        const item = MASTER_DETAIL_ITEMS.find((x) => x.id === selectedItemId);
        if (item) displayText = item.details;
      }
      return (
        <div
          key={key}
          className={`leading-snug ${isBold ? 'font-semibold' : 'font-normal'} ${
            isMatchParent ? 'w-full' : ''
          }`}
          style={{
            color: textColor,
            fontSize: `${Math.min(textSize, 26)}px`,
            marginTop: marginTop ? `${Math.min(marginTop, 20)}px` : undefined,
          }}
        >
          {displayText}
        </div>
      );
    }

    if (node.tag === 'Button') {
      const btnBg =
        bgColor && bgColor.startsWith('#')
          ? bgColor
          : '#059669';
      const isSurfaceBtn = bgAttr === '@color/surface_card';
      return (
        <button
          key={key}
          type="button"
          onClick={() => {
            if (id === 'btn_increment') {
              const next = tapCount + 1;
              setTapCount(next);
              onEmitLog('I', 'MainActivity', `Counter incremented to ${next}`);
              if (next % 5 === 0) showToast(`Milestone: ${next} taps`);
            } else if (id === 'btn_reset') {
              setTapCount(0);
              onEmitLog('D', 'MainActivity', 'Counter reset to 0');
              showToast('Counter reset');
            } else if (id === 'btn_home_action') {
              onEmitLog('I', 'HomeFragment', 'Feed synced from preview action');
              showToast('Feed synced');
            } else if (id === 'btn_back_list') {
              setSelectedItemId(null);
              onEmitLog('D', 'ItemDetailActivity', 'Returned to ItemListActivity');
            } else {
              onEmitLog('D', 'Preview', `Clicked @id/${id || 'button'}`);
              showToast(text || 'Action triggered');
            }
          }}
          className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition-transform active:scale-[0.98] cursor-pointer ${
            isMatchParent ? 'w-full' : 'self-start'
          } ${isSurfaceBtn ? 'border border-slate-300 dark:border-slate-600' : 'shadow-sm'}`}
          style={{
            backgroundColor: isSurfaceBtn && deviceDark ? '#1E293B' : btnBg,
            color:
              isSurfaceBtn && deviceDark
                ? '#F1F5F9'
                : textColorAttr === '@color/white'
                  ? '#FFFFFF'
                  : textColor,
            marginTop: marginTop ? `${Math.min(marginTop, 18)}px` : '10px',
          }}
        >
          {text || 'Button'}
        </button>
      );
    }

    return null;
  };

  const hasBuildErrors = buildResult && !buildResult.success;

  return (
    <aside
      aria-label="Android Device Preview"
      className="flex flex-col h-full min-h-0 bg-[var(--surface-panel)] border-l border-[var(--border-hairline)]"
    >
      {/* Preview toolbar */}
      <div className="flex items-center justify-between px-3 h-9 shrink-0 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Smartphone className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
            Device Preview
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setDeviceDark((v) => !v)}
            className="px-2 py-0.5 text-[11px] rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            {deviceDark ? 'Light UI' : 'Dark UI'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTapCount(0);
              setSelectedItemId(null);
              setActiveNavTab('home');
              onEmitLog('D', 'Preview', 'Restarted virtual activity');
            }}
            aria-label="Restart preview"
            title="Restart preview"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Build error notice if last build failed */}
      {hasBuildErrors && (
        <div className="px-3 py-2 border-b border-[var(--diag-error)]/30 bg-[var(--diag-error-bg)] flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-[var(--diag-error)] min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-medium">
              {buildResult.errorCount} build {buildResult.errorCount === 1 ? 'error' : 'errors'}
            </span>
          </div>
          <button
            type="button"
            onClick={onJumpToFirstError}
            className="text-[var(--diag-error)] font-semibold hover:underline whitespace-nowrap cursor-pointer"
          >
            Inspect
          </button>
        </div>
      )}

      {/* Phone frame container */}
      <div className="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4 bg-[var(--surface-canvas)]">
        <div className="relative w-full max-w-[264px] h-[510px] rounded-[28px] border-[6px] border-slate-800 dark:border-slate-700 bg-slate-900 shadow-xl flex flex-col overflow-hidden shrink-0">
          {/* Top bezel / status bar */}
          <div
            className={`h-7 px-4 flex items-center justify-between text-[10px] font-mono-code shrink-0 ${
              deviceDark ? 'bg-slate-950 text-slate-300' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <span>9:41</span>
            <div className="w-10 h-2.5 rounded-full bg-slate-800/80" aria-hidden="true" />
            <span>100%</span>
          </div>

          {/* App bar */}
          <div className="h-10 px-3 flex items-center gap-2 shrink-0 bg-emerald-600 text-white">
            {templateId === 'master-detail' && selectedItemId && (
              <button
                type="button"
                onClick={() => setSelectedItemId(null)}
                aria-label="Back to item list"
                className="p-0.5 -ml-1 hover:bg-white/15 rounded cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <span className="text-[13px] font-semibold truncate">
              {templateId === 'master-detail' && selectedItemId
                ? MASTER_DETAIL_ITEMS.find((i) => i.id === selectedItemId)?.title ?? 'Detail'
                : resolvedAppName}
            </span>
          </div>

          {/* Dynamic app screen */}
          <div
            className={`relative flex-1 min-h-0 flex flex-col overflow-y-auto ${
              deviceDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'
            }`}
          >
            {templateId === 'master-detail' && !selectedItemId ? (
              <div className="p-3.5 space-y-2.5">
                {parsedLayout && (
                  <div className="pb-1">
                    <h3 className="text-base font-semibold">
                      {resourceIndex.strings.get('list_heading')?.value ?? 'Field Catalog'}
                    </h3>
                    <p
                      className={`text-[11px] ${
                        deviceDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {resourceIndex.strings.get('list_hint')?.value ??
                        'Select any item to inspect'}
                    </p>
                  </div>
                )}
                {MASTER_DETAIL_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedItemId(item.id);
                      onEmitLog(
                        'I',
                        'ItemListActivity',
                        `Opened ItemDetailActivity (item_id=${item.id})`
                      );
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      deviceDark
                        ? 'border-slate-700 bg-slate-800/80 hover:bg-slate-800'
                        : 'border-slate-200 bg-white hover:bg-slate-100/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div
                        className={`text-[10px] truncate mt-0.5 ${
                          deviceDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  </button>
                ))}
              </div>
            ) : parsedLayout ? (
              renderXmlNode(parsedLayout, 'root')
            ) : (
              <div className="flex-1 flex items-center justify-center p-4 text-center text-xs text-slate-500">
                Edit or create a layout XML file to preview your UI.
              </div>
            )}

            {/* Toast overlay */}
            {toastMsg && (
              <div
                role="status"
                className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-slate-900/90 text-white text-[11px] font-medium shadow-md whitespace-nowrap"
              >
                {toastMsg}
              </div>
            )}
          </div>

          {/* Bottom Navigation Bar for Bottom Navigation template */}
          {templateId === 'bottom-navigation' && (
            <nav
              aria-label="Preview bottom navigation"
              className={`h-12 shrink-0 border-t flex items-center justify-around ${
                deviceDark
                  ? 'bg-slate-950 border-slate-800 text-slate-400'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              {(
                [
                  {
                    id: 'home' as const,
                    label: resourceIndex.strings.get('title_home')?.value ?? 'Home',
                    Icon: Home,
                  },
                  {
                    id: 'dashboard' as const,
                    label: resourceIndex.strings.get('title_dashboard')?.value ?? 'Dashboard',
                    Icon: LayoutGrid,
                  },
                  {
                    id: 'notifications' as const,
                    label: resourceIndex.strings.get('title_notifications')?.value ?? 'Alerts',
                    Icon: Bell,
                  },
                ]
              ).map(({ id, label, Icon }) => {
                const active = activeNavTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveNavTab(id);
                      onEmitLog('I', 'MainActivity', `Selected bottom tab: ${id}`);
                    }}
                    className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium cursor-pointer ${
                      active
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Gesture bar */}
          <div
            className={`h-4 flex items-center justify-center shrink-0 ${
              deviceDark ? 'bg-slate-950' : 'bg-slate-100'
            }`}
          >
            <div className="w-20 h-1 rounded-full bg-slate-400/50" />
          </div>
        </div>
      </div>

      {/* Concise layout footnote */}
      <div className="px-3 h-7 shrink-0 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono-code text-[var(--text-muted)]">
        <span className="truncate">{layoutFile?.path.split('/').pop() ?? 'No layout'}</span>
        <span className="shrink-0">
          {buildResult?.manifestSummary
            ? `API ${buildResult.manifestSummary.targetSdk}`
            : 'API 35'}
        </span>
      </div>
    </aside>
  );
};
