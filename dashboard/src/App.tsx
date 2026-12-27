import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { SourceControlBar } from './components/SourceControlBar';
import { StatusCards, type LiveCardSnapshot } from './components/StatusCards';
import { TelemetryCharts } from './components/TelemetryCharts';
import { PumpCalibrationCalculator } from './components/PumpCalibrationCalculator';
import { EventLogTable } from './components/EventLogTable';
import { TRANSLATIONS } from './i18n/translations';
import type {
  DataSourceMode,
  Esp32StatusResponse,
  Language,
  TelemetryPoint,
} from './types/telemetry';
import {
  computeTelemetrySummary,
  exportTelemetryCsv,
  generateDemoMaltingRun,
  parseTelemetryCsv,
} from './utils/telemetry';

export function App() {
  const [lang, setLang] = useState<Language>('en');
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const [sourceMode, setSourceMode] = useState<DataSourceMode>('demo');
  const [demoPresetC, setDemoPresetC] = useState<18 | 25>(18);
  const [points, setPoints] = useState<TelemetryPoint[]>(() => generateDemoMaltingRun(18));
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    const initial = generateDemoMaltingRun(18);
    return Math.max(0, initial.length - 4);
  });

  // Live ESP32 connection state
  const [espEndpoint, setEspEndpoint] = useState<string>('http://192.168.4.1');
  const [liveConnected, setLiveConnected] = useState<boolean>(false);
  const [liveConnecting, setLiveConnecting] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<Esp32StatusResponse | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // MicroSD CSV playback state
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const normalizedEndpoint = useCallback(
    () => espEndpoint.trim().replace(/\/+$/, ''),
    [espEndpoint]
  );

  const fetchEspStatus = useCallback(async (baseUrl: string): Promise<Esp32StatusResponse> => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${baseUrl}/api/status`, { signal: controller.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as Esp32StatusResponse;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  const handleStartDemo = useCallback(
    (presetC: 18 | 25) => {
      stopPolling();
      setLiveConnected(false);
      setLiveConnecting(false);
      setLiveError(null);
      setCsvError(null);
      setSourceMode('demo');
      setDemoPresetC(presetC);
      const demoData = generateDemoMaltingRun(presetC);
      setPoints(demoData);
      setSelectedIndex(Math.max(0, demoData.length - 4));
    },
    [stopPolling]
  );

  const handleConnectLive = useCallback(async () => {
    const baseUrl = normalizedEndpoint();
    if (!baseUrl) return;
    stopPolling();
    setLiveConnecting(true);
    setLiveError(null);

    try {
      const status = await fetchEspStatus(baseUrl);
      setLiveStatus(status);
      setLiveConnected(true);
      setSourceMode('live');

      // Attempt to pull existing MicroSD/RAM CSV history from ESP32
      let seededPoints: TelemetryPoint[] = [];
      try {
        const csvRes = await fetch(`${baseUrl}/api/logs.csv`);
        if (csvRes.ok) {
          const parsed = parseTelemetryCsv(await csvRes.text());
          if (!parsed.error && parsed.points.length > 0) {
            seededPoints = parsed.points;
          }
        }
      } catch {
        // Fallback to live point appending if CSV not ready yet
      }

      const livePoint: TelemetryPoint = {
        timestamp_s: status.uptime_s,
        hours: Number((status.uptime_s / 3600).toFixed(4)),
        air_temp_c: status.air_temp_c,
        bed_temp_c: status.bed_temp_c,
        rh_pct: status.rh_pct,
        cooler_on: status.cooler_on ? 1 : 0,
        purge_on: status.purge_on ? 1 : 0,
        dose_event_ml: 0,
      };

      const initialSeries = seededPoints.length > 0 ? seededPoints : [livePoint];
      setPoints(initialSeries);
      setSelectedIndex(initialSeries.length - 1);

      pollTimerRef.current = window.setInterval(async () => {
        try {
          const next = await fetchEspStatus(baseUrl);
          setLiveStatus(next);
          setLiveError(null);
          setPoints((prev) => {
            const pt: TelemetryPoint = {
              timestamp_s: next.uptime_s,
              hours: Number((next.uptime_s / 3600).toFixed(4)),
              air_temp_c: next.air_temp_c,
              bed_temp_c: next.bed_temp_c,
              rh_pct: next.rh_pct,
              cooler_on: next.cooler_on ? 1 : 0,
              purge_on: next.purge_on ? 1 : 0,
              dose_event_ml: 0,
            };
            const merged = [...prev, pt];
            return merged.length > 1000 ? merged.slice(merged.length - 1000) : merged;
          });
        } catch (err) {
          setLiveError(err instanceof Error ? err.message : 'Poll timeout');
        }
      }, 2000);
    } catch (err) {
      setLiveConnected(false);
      setLiveError(err instanceof Error ? err.message : 'Network unreachable');
    } finally {
      setLiveConnecting(false);
    }
  }, [fetchEspStatus, normalizedEndpoint, stopPolling]);

  const handleDisconnectLive = useCallback(() => {
    stopPolling();
    setLiveConnected(false);
    setLiveConnecting(false);
  }, [stopPolling]);

  const handleSendLiveCommand = useCallback(
    async (path: string) => {
      const baseUrl = normalizedEndpoint();
      if (!baseUrl || !liveConnected) return;
      try {
        await fetch(`${baseUrl}${path}`, { method: 'POST' });
        const fresh = await fetchEspStatus(baseUrl);
        setLiveStatus(fresh);
      } catch (err) {
        setLiveError(err instanceof Error ? err.message : 'Command failed');
      }
    },
    [fetchEspStatus, liveConnected, normalizedEndpoint]
  );

  const handleLoadCsvText = useCallback(
    (csvText: string, filename: string) => {
      const parsed = parseTelemetryCsv(csvText);
      if (parsed.error || parsed.points.length === 0) {
        setCsvError(parsed.error ?? t.csvInvalidError);
        return;
      }
      stopPolling();
      setLiveConnected(false);
      setCsvError(null);
      setCsvFileName(filename);
      setSourceMode('csv');
      setPoints(parsed.points);
      setSelectedIndex(parsed.points.length - 1);
    },
    [stopPolling, t.csvInvalidError]
  );

  const handleExportCsv = useCallback(() => {
    const csvContent = exportTelemetryCsv(points);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      sourceMode === 'demo'
        ? `smart_malting_demo_${demoPresetC}c_72h.csv`
        : 'smart_malting_telemetry.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [demoPresetC, points, sourceMode]);

  const activeSetpointC =
    sourceMode === 'live' && liveStatus
      ? liveStatus.setpoint_c
      : sourceMode === 'demo'
        ? demoPresetC
        : 18.0;
  const activeBandC =
    sourceMode === 'live' && liveStatus ? liveStatus.hysteresis_band_c : 0.5;

  const summary = useMemo(
    () => computeTelemetrySummary(points, activeSetpointC, activeBandC),
    [points, activeSetpointC, activeBandC]
  );

  const cardSnapshot = useMemo<LiveCardSnapshot>(() => {
    if (sourceMode === 'live' && liveStatus) {
      return {
        airTempC: liveStatus.air_temp_c,
        bedTempC: liveStatus.bed_temp_c,
        rhPct: liveStatus.rh_pct,
        setpointC: liveStatus.setpoint_c,
        hysteresisBandC: liveStatus.hysteresis_band_c,
        airSensorOk: liveStatus.air_sensor_ok,
        bedSensorOk: liveStatus.bed_sensor_ok,
        coolerOn: liveStatus.cooler_on,
        purgeOn: liveStatus.purge_on,
        dosingPhase: liveStatus.dosing_phase,
        pumpOn: liveStatus.pump_on,
        pumpSafetyTripped: liveStatus.pump_safety_tripped,
        totalDosedMl: liveStatus.total_dosed_ml,
        nextPurgeInS: liveStatus.next_purge_in_s,
        purgeCount: liveStatus.purge_count,
      };
    }

    const idx = Math.min(Math.max(0, selectedIndex), Math.max(0, points.length - 1));
    const cur = points[idx];
    if (!cur) {
      return {
        airTempC: 18.0,
        bedTempC: 18.3,
        rhPct: 91.0,
        setpointC: activeSetpointC,
        hysteresisBandC: activeBandC,
        airSensorOk: true,
        bedSensorOk: true,
        coolerOn: false,
        purgeOn: false,
        dosingPhase: 'idle',
        pumpOn: false,
        pumpSafetyTripped: false,
        totalDosedMl: 0,
        nextPurgeInS: 10800,
        purgeCount: 0,
      };
    }

    let dosedSoFar = 0;
    let purgesSoFar = 0;
    for (let i = 0; i <= idx; i++) {
      dosedSoFar += points[i].dose_event_ml;
      if (points[i].purge_on === 1 && (i === 0 || points[i - 1].purge_on === 0)) {
        purgesSoFar++;
      }
    }
    const mod = cur.timestamp_s % 10800;
    const nextPurgeInS = cur.purge_on === 1 ? 0 : 10800 - mod;

    return {
      airTempC: cur.air_temp_c,
      bedTempC: cur.bed_temp_c,
      rhPct: cur.rh_pct,
      setpointC: activeSetpointC,
      hysteresisBandC: activeBandC,
      airSensorOk: true,
      bedSensorOk: true,
      coolerOn: cur.cooler_on === 1,
      purgeOn: cur.purge_on === 1,
      dosingPhase: cur.dose_event_ml > 0 ? 'dosing' : 'idle',
      pumpOn: cur.dose_event_ml > 0,
      pumpSafetyTripped: false,
      totalDosedMl: dosedSoFar,
      nextPurgeInS,
      purgeCount: purgesSoFar,
    };
  }, [activeBandC, activeSetpointC, liveStatus, points, selectedIndex, sourceMode]);

  const handleJumpToTimestamp = useCallback(
    (timestampS: number) => {
      const idx = points.findIndex((p) => p.timestamp_s === timestampS);
      if (idx >= 0) {
        setSelectedIndex(idx);
      }
    },
    [points]
  );

  return (
    <div className="min-h-screen bg-[#F4F7F8] text-slate-900">
      <HeaderBar
        t={t}
        lang={lang}
        onChangeLang={setLang}
        sourceMode={sourceMode}
        liveConnected={liveConnected}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
        <SourceControlBar
          t={t}
          sourceMode={sourceMode}
          demoPresetC={demoPresetC}
          onStartDemo={handleStartDemo}
          espEndpoint={espEndpoint}
          onChangeEndpoint={setEspEndpoint}
          liveConnected={liveConnected}
          liveConnecting={liveConnecting}
          liveError={liveError}
          onConnectLive={() => void handleConnectLive()}
          onDisconnectLive={handleDisconnectLive}
          onSendLiveCommand={handleSendLiveCommand}
          pumpSafetyTripped={liveStatus?.pump_safety_tripped ?? false}
          csvFileName={csvFileName}
          csvError={csvError}
          onLoadCsvText={handleLoadCsvText}
          onExportCsv={handleExportCsv}
        />

        <StatusCards t={t} snapshot={cardSnapshot} />

        <TelemetryCharts
          t={t}
          points={points}
          summary={summary}
          setpointC={activeSetpointC}
          bandC={activeBandC}
          selectedIndex={selectedIndex}
          onSelectIndex={setSelectedIndex}
          showScrubber={sourceMode !== 'live'}
        />

        <PumpCalibrationCalculator t={t} />

        <EventLogTable
          t={t}
          points={points}
          onJumpToTimestamp={sourceMode !== 'live' ? handleJumpToTimestamp : undefined}
        />
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white/80 py-5">
        <div className="mx-auto max-w-7xl px-4 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
          {t.footerNote}
        </div>
      </footer>
    </div>
  );
}

export default App;
