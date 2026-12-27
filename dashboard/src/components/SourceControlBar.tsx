import { useRef, useState } from 'react';
import {
  Play,
  Wifi,
  WifiOff,
  Upload,
  Download,
  Droplets,
  Wind,
  SlidersHorizontal,
  OctagonAlert,
  RotateCcw,
  Timer,
} from 'lucide-react';
import type { DataSourceMode } from '../types/telemetry';
import type { TranslationBundle } from '../i18n/translations';

interface SourceControlBarProps {
  t: TranslationBundle;
  sourceMode: DataSourceMode;
  demoPresetC: 18 | 25;
  onStartDemo: (presetC: 18 | 25) => void;
  espEndpoint: string;
  onChangeEndpoint: (url: string) => void;
  liveConnected: boolean;
  liveConnecting: boolean;
  liveError: string | null;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onSendLiveCommand: (path: string) => Promise<void>;
  pumpSafetyTripped: boolean;
  csvFileName: string | null;
  csvError: string | null;
  onLoadCsvText: (text: string, filename: string) => void;
  onExportCsv: () => void;
}

export function SourceControlBar({
  t,
  sourceMode,
  demoPresetC,
  onStartDemo,
  espEndpoint,
  onChangeEndpoint,
  liveConnected,
  liveConnecting,
  liveError,
  onConnectLive,
  onDisconnectLive,
  onSendLiveCommand,
  pumpSafetyTripped,
  csvFileName,
  csvError,
  onLoadCsvText,
  onExportCsv,
}: SourceControlBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoadCsvText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  return (
    <section
      aria-label={t.sourcePanelTitle}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">
            {t.sourcePanelTitle}
          </h2>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {t.competitionBadge}
          </span>
        </div>

        <button
          id="export-csv-btn"
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t.csvExportBtn}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. Demo Mode (72h Malting Run) */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-4 transition ${
            sourceMode === 'demo'
              ? 'border-teal-300 bg-teal-50/40'
              : 'border-slate-200 bg-slate-50/60'
          }`}
        >
          <div>
            <button
              id="demo-mode-btn"
              type="button"
              onClick={() => onStartDemo(18)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t.demoButton}
            </button>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {t.demoButtonSub}
            </p>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              id="demo-preset-18-btn"
              type="button"
              onClick={() => onStartDemo(18)}
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                sourceMode === 'demo' && demoPresetC === 18
                  ? 'border-teal-600 bg-white text-teal-800 shadow-2xs'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.presetMalting}
            </button>
            <button
              id="demo-preset-25-btn"
              type="button"
              onClick={() => onStartDemo(25)}
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                sourceMode === 'demo' && demoPresetC === 25
                  ? 'border-amber-500 bg-white text-amber-800 shadow-2xs'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.presetAmbient}
            </button>
          </div>
        </div>

        {/* 2. ESP32 Wi-Fi JSON Endpoint */}
        <div
          className={`flex flex-col justify-between rounded-xl border p-4 transition ${
            sourceMode === 'live'
              ? 'border-emerald-300 bg-emerald-50/30'
              : 'border-slate-200 bg-slate-50/60'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="esp32-endpoint-input"
                className="text-xs font-semibold text-slate-700"
              >
                {t.espEndpointLabel}
              </label>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                  liveConnected ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {liveConnected ? (
                  <>
                    <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.connectedLive}
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.disconnected}
                  </>
                )}
              </span>
            </div>

            <div className="mt-2 flex gap-2">
              <input
                id="esp32-endpoint-input"
                type="url"
                value={espEndpoint}
                onChange={(e) => onChangeEndpoint(e.target.value)}
                placeholder="http://192.168.4.1"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
              {liveConnected ? (
                <button
                  id="disconnect-esp-btn"
                  type="button"
                  onClick={onDisconnectLive}
                  className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  {t.disconnectBtn}
                </button>
              ) : (
                <button
                  id="connect-esp-btn"
                  type="button"
                  disabled={liveConnecting}
                  onClick={onConnectLive}
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {liveConnecting ? t.connecting : t.connectBtn}
                </button>
              )}
            </div>

            {liveError && (
              <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
                {t.connectionErrorPrefix} {liveError}
              </p>
            )}
          </div>

          <div className="mt-3">
            <div className="mb-1.5 text-[11px] font-medium text-slate-500">
              {t.liveControlsTitle}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                id="live-preset-btn"
                type="button"
                disabled={!liveConnected}
                onClick={() => void onSendLiveCommand('/api/preset')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                {t.togglePresetBtn}
              </button>
              <button
                id="live-dose-btn"
                type="button"
                disabled={!liveConnected}
                onClick={() => void onSendLiveCommand('/api/dose?ml=10.0')}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Droplets className="h-3 w-3" aria-hidden="true" />
                {t.dose10mlBtn}
              </button>
              <button
                id="live-purge-btn"
                type="button"
                disabled={!liveConnected}
                onClick={() => void onSendLiveCommand('/api/purge')}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Wind className="h-3 w-3" aria-hidden="true" />
                {t.manualPurgeBtn}
              </button>
              <button
                id="live-cal10s-btn"
                type="button"
                disabled={!liveConnected}
                onClick={() => void onSendLiveCommand('/api/calibrate-run')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Timer className="h-3 w-3" aria-hidden="true" />
                {t.cal10sBtn}
              </button>
              {pumpSafetyTripped ? (
                <button
                  id="live-reset-safety-btn"
                  type="button"
                  disabled={!liveConnected}
                  onClick={() => void onSendLiveCommand('/api/reset-safety')}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-45"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t.resetSafetyBtn}
                </button>
              ) : (
                <button
                  id="live-estop-btn"
                  type="button"
                  disabled={!liveConnected}
                  onClick={() => void onSendLiveCommand('/api/emergency-stop')}
                  className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <OctagonAlert className="h-3 w-3" aria-hidden="true" />
                  {t.estopBtn}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. MicroSD CSV Drag-and-Drop Playback */}
        <div
          id="csv-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
            isDragging
              ? 'border-teal-600 bg-teal-50'
              : sourceMode === 'csv'
                ? 'border-sky-300 bg-sky-50/40 hover:border-sky-400'
                : 'border-slate-300 bg-slate-50/60 hover:border-teal-500 hover:bg-teal-50/20'
          }`}
        >
          <input
            ref={fileInputRef}
            id="csv-file-input"
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-600 shadow-2xs ring-1 ring-slate-200">
            <Upload className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="mt-2 text-xs font-semibold text-slate-800">{t.csvDropTitle}</div>
          <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-slate-500">
            {t.csvDropHint}
          </p>

          {csvFileName && sourceMode === 'csv' && (
            <div className="mt-2 rounded-md bg-sky-100 px-2.5 py-1 font-mono text-[11px] font-medium text-sky-900">
              {t.csvLoadedLabel} {csvFileName}
            </div>
          )}

          {csvError && (
            <p className="mt-2 rounded-md bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700">
              {csvError}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
