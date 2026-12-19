import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Bookmark,
  HeartHandshake,
  Layers,
  Settings2,
  WifiOff,
  X,
} from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import {
  DEFAULT_GLASS_SETTINGS,
  normalizeGlassSettings,
  type GlassSettings,
} from '../lib/workspaceStorage.ts';

interface GlassAppearancePopoverProps {
  open: boolean;
  id: string;
  settings: GlassSettings;
  language: LanguageCode;
  onChange: (next: GlassSettings) => void;
  onReset: () => void;
  onClose: () => void;
}

const PRESETS: Array<{ id: string; labelEn: string; labelHi: string; value: Partial<GlassSettings> }> = [
  {
    id: 'clear',
    labelEn: 'Clear',
    labelHi: 'पारदर्शी',
    value: { blur: 8, opacity: 0.12, saturation: 1.1, edge: 0.85 },
  },
  {
    id: 'frosted',
    labelEn: 'Frosted',
    labelHi: 'फ़्रॉस्टेड',
    value: DEFAULT_GLASS_SETTINGS,
  },
  {
    id: 'solid',
    labelEn: 'Solid',
    labelHi: 'ठोस',
    value: { blur: 32, opacity: 0.86, saturation: 1.0, edge: 0.35 },
  },
];

export const GlassAppearancePopover: React.FC<GlassAppearancePopoverProps> = ({
  open,
  id,
  settings,
  language,
  onChange,
  onReset,
  onClose,
}) => {
  const isHi = language === 'hi';
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [open]);

  if (!open) return null;

  const update = (patch: Partial<GlassSettings>) => {
    onChange(normalizeGlassSettings({ ...settings, ...patch }));
  };

  return (
    <aside
      ref={panelRef}
      id={id}
      role="dialog"
      aria-label={isHi ? 'ग्लास स्वरूप' : 'Glass appearance'}
      className="fixed sm:absolute right-2.5 sm:right-3 top-[calc(58px+var(--safe-top))] sm:top-[calc(100%+8px)] z-50 w-[min(310px,calc(100vw-20px))] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-[18px] sm:rounded-[22px] gg-glass-overlay p-4 sm:p-5 text-zinc-900 dark:text-zinc-100 no-print"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Settings2 className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" aria-hidden="true" />
          <h2 className="font-sans text-[16px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {isHi ? 'ग्लास स्वरूप' : 'Glass appearance'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isHi ? 'ग्लास सेटिंग्स बंद करें' : 'Close glass settings'}
          className="w-8 h-8 rounded-full grid place-items-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-900/8 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 mb-4">
        {isHi
          ? 'संपूर्ण कार्यस्थल में ग्लास सामग्री को समायोजित करें।'
          : 'Adjust the glass material across your workspace.'}
      </p>

      <div
        aria-hidden="true"
        className="gw-material-sample h-[82px] rounded-[13px] border border-zinc-900/10 dark:border-white/12 flex items-center justify-center gap-2.5 mb-4 text-xs text-zinc-700 dark:text-zinc-200"
      >
        <Layers className="w-6 h-6 opacity-80" strokeWidth={1.3} />
        <span>{isHi ? 'लाइव सामग्री पूर्वावलोकन' : 'Live material preview'}</span>
      </div>

      <div
        className="grid grid-cols-3 gap-1.5 mb-5"
        role="group"
        aria-label={isHi ? 'ग्लास प्रीसेट' : 'Glass presets'}
      >
        {PRESETS.map((preset) => {
          const isMatch =
            Math.abs(settings.blur - (preset.value.blur ?? 0)) < 1 &&
            Math.abs(settings.opacity - (preset.value.opacity ?? 0)) < 0.03;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => update(preset.value)}
              className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                isMatch
                  ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-900/12 dark:border-white/12 hover:bg-zinc-900/5 dark:hover:bg-white/8 text-zinc-800 dark:text-zinc-200'
              }`}
            >
              {isHi ? preset.labelHi : preset.labelEn}
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {[
          {
            key: 'blur' as const,
            label: isHi ? 'ब्लर (Blur)' : 'Blur',
            min: 0,
            max: 40,
            step: 1,
            display: `${Math.round(settings.blur)} px`,
          },
          {
            key: 'opacity' as const,
            label: isHi ? 'अपारदर्शिता (Opacity)' : 'Opacity',
            min: 0.08,
            max: 0.9,
            step: 0.01,
            display: `${Math.round(settings.opacity * 100)}%`,
          },
          {
            key: 'saturation' as const,
            label: isHi ? 'संतृप्ति (Saturation)' : 'Saturation',
            min: 0.5,
            max: 2,
            step: 0.05,
            display: `${Math.round(settings.saturation * 100)}%`,
          },
          {
            key: 'edge' as const,
            label: isHi ? 'एज लाइट (Edge light)' : 'Edge light',
            min: 0,
            max: 1,
            step: 0.05,
            display: `${Math.round(settings.edge * 100)}%`,
          },
        ].map((ctrl) => (
          <label key={ctrl.key} className="block">
            <span className="flex items-center justify-between text-xs font-medium text-zinc-800 dark:text-zinc-200">
              <span>{ctrl.label}</span>
              <output className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                {ctrl.display}
              </output>
            </span>
            <input
              type="range"
              aria-label={ctrl.label}
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step}
              value={settings[ctrl.key]}
              onChange={(e) => update({ [ctrl.key]: Number(e.target.value) })}
              className="w-full mt-2 h-4 accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
            />
          </label>
        ))}
      </div>

      <label className="flex items-center justify-between text-xs font-medium text-zinc-800 dark:text-zinc-200 mt-5">
        <span>{isHi ? 'ग्लास टिंट (Tint)' : 'Glass tint'}</span>
        <input
          type="color"
          aria-label={isHi ? 'ग्लास टिंट चुनें' : 'Choose glass tint'}
          value={settings.tint}
          onChange={(e) => update({ tint: e.target.value })}
          className="h-7 w-11 p-0.5 rounded-md border border-zinc-900/15 dark:border-white/15 bg-transparent cursor-pointer"
        />
      </label>

      <button
        type="button"
        onClick={onReset}
        className="w-full mt-5 py-2 text-xs font-medium rounded-lg border border-zinc-900/12 dark:border-white/14 hover:bg-zinc-900/5 dark:hover:bg-white/8 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
      >
        {isHi ? 'स्वरूप रीसेट करें' : 'Reset appearance'}
      </button>
    </aside>
  );
};

interface WorkspaceAlertsPopoverProps {
  open: boolean;
  language: LanguageCode;
  isOffline: boolean;
  mapsQuotaExceeded: boolean;
  signedIn: boolean;
  savedProfilesCount: number;
  savedMatchesCount: number;
  onOpenSavedCharts: () => void;
  onOpenMatches: () => void;
  onClose: () => void;
}

export const WorkspaceAlertsPopover: React.FC<WorkspaceAlertsPopoverProps> = ({
  open,
  language,
  isOffline,
  mapsQuotaExceeded,
  signedIn,
  savedProfilesCount,
  savedMatchesCount,
  onOpenSavedCharts,
  onOpenMatches,
  onClose,
}) => {
  if (!open) return null;
  const isHi = language === 'hi';

  const items: Array<{
    id: string;
    icon: React.ReactNode;
    title: string;
    detail: string;
    tone: 'warn' | 'neutral';
    onClick?: () => void;
  }> = [];

  if (isOffline) {
    items.push({
      id: 'offline',
      icon: <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
      title: isHi ? 'ऑफ़लाइन मोड सक्रिय' : 'Offline mode active',
      detail: isHi
        ? 'स्थानीय गणना चालू है; नेटवर्क मिलने पर क्लाउड सिंक फिर शुरू होगा।'
        : 'Local Jyotish calculations continue; cloud sync resumes when online.',
      tone: 'warn',
    });
  }

  if (mapsQuotaExceeded) {
    items.push({
      id: 'quota',
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
      title: isHi ? 'स्थान खोज कोटा समाप्त' : 'Location search quota reached',
      detail: isHi
        ? 'अंतर्निहित शहर सूची और निर्देशांक अभी भी उपलब्ध हैं।'
        : 'Built-in city gazetteer and manual coordinates remain available.',
      tone: 'warn',
    });
  }

  if (signedIn && savedProfilesCount > 0) {
    items.push({
      id: 'charts',
      icon: <Bookmark className="w-4 h-4 text-zinc-600 dark:text-zinc-300 shrink-0" />,
      title: isHi ? `${savedProfilesCount} सहेजी गईं कुंडलियाँ` : `${savedProfilesCount} saved Kundalis`,
      detail: isHi ? 'क्लाउड संग्रह खोलने के लिए टैप करें।' : 'Tap to open your synced chart library.',
      tone: 'neutral',
      onClick: () => {
        onClose();
        onOpenSavedCharts();
      },
    });
  }

  if (signedIn && savedMatchesCount > 0) {
    items.push({
      id: 'matches',
      icon: <HeartHandshake className="w-4 h-4 text-zinc-600 dark:text-zinc-300 shrink-0" />,
      title: isHi ? `${savedMatchesCount} मिलान रिपोर्ट` : `${savedMatchesCount} match reports`,
      detail: isHi ? 'कुंडली मिलान अनुभाग देखें।' : 'Tap to review saved matchmaking reports.',
      tone: 'neutral',
      onClick: () => {
        onClose();
        onOpenMatches();
      },
    });
  }

  return (
    <aside
      role="dialog"
      aria-label={isHi ? 'सूचनाएँ' : 'Notifications'}
      className="fixed sm:absolute right-2.5 sm:right-3 top-[calc(58px+var(--safe-top))] sm:top-[calc(100%+8px)] z-50 w-[min(300px,calc(100vw-20px))] rounded-[16px] sm:rounded-[18px] gg-glass-overlay p-4 sm:p-5 text-zinc-900 dark:text-zinc-100 no-print"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="font-sans text-[15px] font-semibold text-zinc-950 dark:text-zinc-50">
          {items.some((i) => i.tone === 'warn')
            ? isHi ? 'कार्यस्थल स्थिति' : 'Workspace notices'
            : isHi ? 'सब अद्यतन है।' : "You're all caught up."}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={isHi ? 'सूचनाएँ बंद करें' : 'Close notifications'}
          className="w-8 h-8 rounded-full grid place-items-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-900/8 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {isHi ? 'कोई नई सूचना नहीं है।' : 'No new notifications.'}
        </p>
      ) : (
        <div className="divide-y divide-zinc-900/8 dark:divide-white/10 mt-2">
          {items.map((item) => {
            const inner = (
              <div className="flex items-start gap-2.5 py-2.5 text-left">
                <div className="mt-0.5">{item.icon}</div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </div>
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                    {item.detail}
                  </div>
                </div>
              </div>
            );

            return item.onClick ? (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="w-full rounded-lg hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.06] px-1.5 -mx-1.5 transition-colors cursor-pointer"
              >
                {inner}
              </button>
            ) : (
              <div key={item.id}>{inner}</div>
            );
          })}
        </div>
      )}
    </aside>
  );
};
