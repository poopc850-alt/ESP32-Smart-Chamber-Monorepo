import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ReferenceLine,
} from 'recharts';
import type { TelemetryPoint, TelemetrySummary } from '../types/telemetry';
import type { TranslationBundle } from '../i18n/translations';
import { formatHourMinute } from '../utils/telemetry';

type WindowFilter = 'all' | 'day1' | 'day2' | 'day3' | 'zoom6h';

interface TelemetryChartsProps {
  t: TranslationBundle;
  points: TelemetryPoint[];
  summary: TelemetrySummary;
  setpointC: number;
  bandC: number;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  showScrubber: boolean;
}

interface ChartDatum extends TelemetryPoint {
  dose_marker_y: number | null;
  cooler_band_y: number;
  purge_band_y: number;
}

interface TooltipPayloadEntry {
  payload?: ChartDatum;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  t: TranslationBundle;
}

function TelemetryTooltip({ active, payload, t }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div
      className="rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-xs"
      style={{ fontFamily: "'Sarabun', 'TH Sarabun New', 'TH SarabunPSK', sans-serif" }}
    >
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-slate-100 pb-1.5">
        <span className="font-sans font-semibold text-slate-900">
          {t.tooltipHour}{' '}
          <span className="font-mono tabular-nums">{formatHourMinute(d.timestamp_s)}</span>
        </span>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          t = {d.timestamp_s.toLocaleString()} s
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-slate-600">
            <span className="h-2 w-2 rounded-full bg-teal-600" />
            {t.legendAirTemp}
          </span>
          <span className="font-mono font-semibold text-teal-800 tabular-nums">
            {d.air_temp_c.toFixed(2)} °C
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-slate-600">
            <span className="h-2 w-2 rounded-full bg-amber-600" />
            {t.legendBedTemp}
          </span>
          <span className="font-mono font-semibold text-amber-800 tabular-nums">
            {d.bed_temp_c.toFixed(2)} °C
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-slate-600">
            <span className="h-2 w-2 rounded-full bg-sky-600" />
            {t.legendRh}
          </span>
          <span className="font-mono font-semibold text-sky-800 tabular-nums">
            {d.rh_pct.toFixed(1)} %
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-1.5 font-sans text-[11px]">
          <span
            className={`rounded px-1.5 py-0.5 font-semibold ${
              d.cooler_on === 1
                ? 'bg-teal-100 text-teal-800'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            TEC: {d.cooler_on === 1 ? t.stateOn : t.stateOff}
          </span>
          {d.purge_on === 1 && (
            <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-800">
              {t.legendPurgeSpike}
            </span>
          )}
          {d.dose_event_ml > 0 && (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
              {t.tooltipDose}: +{d.dose_event_ml.toFixed(1)} mL
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function TelemetryCharts({
  t,
  points,
  summary,
  setpointC,
  bandC,
  selectedIndex,
  onSelectIndex,
  showScrubber,
}: TelemetryChartsProps) {
  const [windowFilter, setWindowFilter] = useState<WindowFilter>('all');

  const filteredPoints = useMemo<ChartDatum[]>(() => {
    if (points.length === 0) return [];
    const maxHours = points[points.length - 1].hours;

    const slice = points.filter((p) => {
      switch (windowFilter) {
        case 'day1':
          return p.hours >= 0 && p.hours <= 24;
        case 'day2':
          return p.hours >= 24 && p.hours <= 48;
        case 'day3':
          return p.hours >= 48 && p.hours <= 72;
        case 'zoom6h': {
          const endH = Math.min(maxHours, Math.max(12, Math.min(36, maxHours)));
          const startH = Math.max(0, endH - 6);
          return p.hours >= startH && p.hours <= endH;
        }
        default:
          return true;
      }
    });

    const source = slice.length > 0 ? slice : points;
    return source.map((p) => ({
      ...p,
      dose_marker_y: p.dose_event_ml > 0 ? p.air_temp_c : null,
      cooler_band_y: p.cooler_on === 1 ? 66 : 60,
      purge_band_y: p.purge_on === 1 ? 73 : 60,
    }));
  }, [points, windowFilter]);

  const purgeEvents = useMemo(
    () =>
      filteredPoints.filter(
        (p, idx) =>
          p.purge_on === 1 && (idx === 0 || filteredPoints[idx - 1].purge_on === 0)
      ),
    [filteredPoints]
  );

  const doseEvents = useMemo(
    () => filteredPoints.filter((p) => p.dose_event_ml > 0),
    [filteredPoints]
  );

  const yDomainTemp = useMemo<[number, number]>(() => {
    if (filteredPoints.length === 0) return [setpointC - 3, setpointC + 5];
    let minT = setpointC - bandC - 1.0;
    let maxT = setpointC + bandC + 1.5;
    for (const p of filteredPoints) {
      if (p.air_temp_c < minT) minT = p.air_temp_c;
      if (p.bed_temp_c < minT) minT = p.bed_temp_c;
      if (p.air_temp_c > maxT) maxT = p.air_temp_c;
      if (p.bed_temp_c > maxT) maxT = p.bed_temp_c;
    }
    const minBound = Math.floor((minT - 0.5) / 2) * 2;
    const maxBound = Math.ceil((maxT + 0.5) / 2) * 2;
    return [minBound, maxBound];
  }, [filteredPoints, setpointC, bandC]);

  const activePoint =
    points[Math.min(Math.max(0, selectedIndex), Math.max(0, points.length - 1))];

  const windowButtons: Array<{ id: WindowFilter; label: string }> = [
    { id: 'all', label: t.windowAll },
    { id: 'day1', label: t.windowDay1 },
    { id: 'day2', label: t.windowDay2 },
    { id: 'day3', label: t.windowDay3 },
    { id: 'zoom6h', label: t.window6h },
  ];

  return (
    <section className="space-y-4">
      {/* Statistical Summary Ribbon */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">
            {t.summaryTitle}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.windowLabel}>
            {windowButtons.map((btn) => (
              <button
                key={btn.id}
                id={`window-${btn.id}-btn`}
                type="button"
                onClick={() => setWindowFilter(btn.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  windowFilter === btn.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[11px] font-medium text-slate-500">{t.statDuration}</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
              {summary.durationHours.toFixed(1)} h
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[11px] font-medium text-slate-500">{t.statAirMeanSd}</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-teal-800 tabular-nums">
              {summary.airMeanC.toFixed(2)} ± {summary.airStdC.toFixed(2)} °C
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[11px] font-medium text-slate-500">{t.statBedMeanSd}</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-amber-800 tabular-nums">
              {summary.bedMeanC.toFixed(2)} ± {summary.bedStdC.toFixed(2)} °C
            </dd>
          </div>
          <div className="rounded-xl bg-teal-50/70 p-3">
            <dt className="text-[11px] font-medium text-teal-800">
              {t.statBandStability}{' '}
              <span className="text-[10px] font-normal text-teal-700">({t.settledNote})</span>
            </dt>
            <dd
              className="mt-1 font-mono text-sm font-bold text-teal-900 tabular-nums"
              data-testid="stat-band-stability"
            >
              {summary.inBandPctSettled.toFixed(1)}%
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[11px] font-medium text-slate-500">{t.statCoolerDuty}</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
              {summary.coolerDutyPct.toFixed(1)}%
            </dd>
          </div>
          <div className="rounded-xl bg-indigo-50/70 p-3">
            <dt className="text-[11px] font-medium text-indigo-800">{t.statPurgeCycles}</dt>
            <dd
              className="mt-1 font-mono text-sm font-bold text-indigo-900 tabular-nums"
              data-testid="stat-purge-count"
            >
              {summary.purgeEventCount}
            </dd>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3">
            <dt className="text-[11px] font-medium text-emerald-800">{t.statTotalGa3}</dt>
            <dd
              className="mt-1 font-mono text-sm font-bold text-emerald-900 tabular-nums"
              data-testid="stat-total-ga3"
            >
              {summary.totalDosedMl.toFixed(1)} mL
            </dd>
          </div>
        </dl>

        {/* Playback Scrubber for Demo & MicroSD CSV Inspection */}
        {showScrubber && points.length > 1 && activePoint && (
          <div className="mt-4 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-4">
            <label
              htmlFor="playback-scrubber"
              className="shrink-0 text-xs font-semibold text-slate-700"
            >
              {t.playbackScrubber}:
            </label>
            <input
              id="playback-scrubber"
              type="range"
              min={0}
              max={points.length - 1}
              value={selectedIndex}
              onChange={(e) => onSelectIndex(Number(e.target.value))}
              className="lab-slider flex-1"
            />
            <span className="shrink-0 font-mono text-xs font-semibold text-teal-800 tabular-nums">
              {t.playbackAt} {formatHourMinute(activePoint.timestamp_s)} ({activePoint.air_temp_c.toFixed(2)} °C)
            </span>
          </div>
        )}
      </div>

      {/* Chart 1: Thermal Stability & GA3 Dosing */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
              {t.chartThermalTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.chartThermalSub}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-teal-600" />
              {t.legendAirTemp}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-amber-600" />
              {t.legendBedTemp}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-4 rounded-xs border border-teal-300 bg-teal-100/70" />
              {t.legendSetpointBand}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 bg-indigo-400" />
              {t.legendPurgeSpike}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-emerald-200" />
              {t.legendGa3Dose}
            </span>
          </div>
        </div>

        <div className="min-w-0 w-full" style={{ height: 340 }} data-testid="thermal-chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={filteredPoints}
              margin={{ top: 14, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="hours"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(v: number) => `${Math.round(v)}h`}
                tick={{ fontSize: 11, fill: '#475569', fontFamily: "'Sarabun', sans-serif" }}
                stroke="#CBD5E1"
              />
              <YAxis
                domain={yDomainTemp}
                tickCount={6}
                tickFormatter={(v: number) => `${v.toFixed(1)}°`}
                tick={{ fontSize: 11, fill: '#475569', fontFamily: "'Sarabun', sans-serif" }}
                stroke="#CBD5E1"
                width={48}
              />
              <Tooltip content={<TelemetryTooltip t={t} />} />

              {/* ±0.5 °C Target Setpoint Band */}
              <ReferenceArea
                y1={setpointC - bandC}
                y2={setpointC + bandC}
                fill="#0D9488"
                fillOpacity={0.12}
                stroke="#0D9488"
                strokeOpacity={0.28}
                strokeDasharray="2 2"
              />

              {/* Exact Setpoint Reference Line */}
              <ReferenceLine
                y={setpointC}
                stroke="#0F766E"
                strokeDasharray="5 4"
                strokeWidth={1.5}
              />

              {/* CO2 Air-Rest Purge Vertical Indicators */}
              {purgeEvents.map((ev) => (
                <ReferenceLine
                  key={`purge-t-${ev.timestamp_s}`}
                  x={ev.hours}
                  stroke="#6366F1"
                  strokeOpacity={0.32}
                  strokeWidth={1.25}
                />
              ))}

              {/* GA3 Dosing Vertical Markers */}
              {doseEvents.map((ev) => (
                <ReferenceLine
                  key={`dose-t-${ev.timestamp_s}`}
                  x={ev.hours}
                  stroke="#059669"
                  strokeDasharray="3 3"
                  strokeWidth={1.75}
                  label={{
                    value: `GA3 +${ev.dose_event_ml.toFixed(0)}mL`,
                    position: 'insideTopRight',
                    fill: '#047857',
                    fontSize: 10,
                    fontWeight: 700,
                    fontFamily: "'Sarabun', sans-serif",
                  }}
                />
              ))}

              {/* Playback cursor indicator */}
              {showScrubber && activePoint && (
                <ReferenceLine
                  x={activePoint.hours}
                  stroke="#0F172A"
                  strokeWidth={1.5}
                  strokeOpacity={0.5}
                />
              )}

              <Line
                type="monotone"
                dataKey="air_temp_c"
                name={t.legendAirTemp}
                stroke="#0D9488"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="bed_temp_c"
                name={t.legendBedTemp}
                stroke="#D97706"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Scatter
                dataKey="dose_marker_y"
                name={t.legendGa3Dose}
                fill="#059669"
                stroke="#FFFFFF"
                strokeWidth={2}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Relative Humidity & Actuator Activity */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
              {t.chartHumidityTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.chartHumiditySub}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-sky-600" />
              {t.legendRh}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-teal-500/30 border border-teal-500/60" />
              {t.legendCoolerOn}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-indigo-500/40 border border-indigo-600" />
              {t.legendPurgeOn}
            </span>
          </div>
        </div>

        <div className="min-w-0 w-full" style={{ height: 260 }} data-testid="humidity-chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={filteredPoints}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="hours"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(v: number) => `${Math.round(v)}h`}
                tick={{ fontSize: 11, fill: '#475569', fontFamily: "'Sarabun', sans-serif" }}
                stroke="#CBD5E1"
              />
              <YAxis
                domain={[60, 100]}
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fontSize: 11, fill: '#475569', fontFamily: "'Sarabun', sans-serif" }}
                stroke="#CBD5E1"
                width={46}
              />
              <Tooltip content={<TelemetryTooltip t={t} />} />

              {/* Optimal germination humidity zone 85-95% RH */}
              <ReferenceArea
                y1={85}
                y2={95}
                fill="#0284C7"
                fillOpacity={0.07}
              />

              {/* Actuator activity bottom ribbons */}
              <Area
                type="stepAfter"
                dataKey="cooler_band_y"
                baseValue={60}
                fill="#0D9488"
                fillOpacity={0.18}
                stroke="none"
                isAnimationActive={false}
              />
              <Area
                type="stepAfter"
                dataKey="purge_band_y"
                baseValue={60}
                fill="#4F46E5"
                fillOpacity={0.35}
                stroke="#4F46E5"
                strokeWidth={1}
                isAnimationActive={false}
              />

              <Line
                type="monotone"
                dataKey="rh_pct"
                name={t.legendRh}
                stroke="#0284C7"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
