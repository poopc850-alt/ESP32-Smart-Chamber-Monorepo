import { FlaskConical, Radio, FileSpreadsheet, PlayCircle } from 'lucide-react';
import type { DataSourceMode, Language } from '../types/telemetry';
import type { TranslationBundle } from '../i18n/translations';

interface HeaderBarProps {
  t: TranslationBundle;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  sourceMode: DataSourceMode;
  liveConnected: boolean;
}

export function HeaderBar({
  t,
  lang,
  onChangeLang,
  sourceMode,
  liveConnected,
}: HeaderBarProps) {
  const modeMeta =
    sourceMode === 'live'
      ? {
          label: t.modeLive,
          icon: Radio,
          className: liveConnected
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-amber-50 text-amber-800 border-amber-200',
        }
      : sourceMode === 'csv'
        ? {
            label: t.modeCsv,
            icon: FileSpreadsheet,
            className: 'bg-sky-50 text-sky-800 border-sky-200',
          }
        : {
            label: t.modeDemo,
            icon: PlayCircle,
            className: 'bg-teal-50 text-teal-800 border-teal-200',
          };

  const ModeIcon = modeMeta.icon;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <FlaskConical className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {t.appTitle}
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              {t.appSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${modeMeta.className}`}
            data-testid="active-mode-badge"
          >
            <ModeIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {modeMeta.label}
          </span>

          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            role="group"
            aria-label="Language switcher"
          >
            <button
              id="lang-en-btn"
              type="button"
              onClick={() => onChangeLang('en')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                lang === 'en'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              id="lang-th-btn"
              type="button"
              onClick={() => onChangeLang('th')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                lang === 'th'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ไทย
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
