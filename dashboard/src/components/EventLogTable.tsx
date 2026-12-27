import { useMemo, useState } from 'react';
import { Droplets, Wind } from 'lucide-react';
import type { TelemetryPoint } from '../types/telemetry';
import type { TranslationBundle } from '../i18n/translations';
import { formatHourMinute } from '../utils/telemetry';

interface EventLogTableProps {
  t: TranslationBundle;
  points: TelemetryPoint[];
  onJumpToTimestamp?: (timestampS: number) => void;
}

interface ExtractedEvent {
  key: string;
  timestampS: number;
  type: 'dose' | 'purge';
  airTempC: number;
  bedTempC: number;
  rhPct: number;
  detail: string;
}

export function EventLogTable({ t, points, onJumpToTimestamp }: EventLogTableProps) {
  const [filter, setFilter] = useState<'all' | 'dose' | 'purge'>('all');

  const events = useMemo<ExtractedEvent[]>(() => {
    const list: ExtractedEvent[] = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (p.dose_event_ml > 0) {
        list.push({
          key: `dose-${p.timestamp_s}`,
          timestampS: p.timestamp_s,
          type: 'dose',
          airTempC: p.air_temp_c,
          bedTempC: p.bed_temp_c,
          rhPct: p.rh_pct,
          detail: `+${p.dose_event_ml.toFixed(1)} mL GA3`,
        });
      }
      if (p.purge_on === 1 && (i === 0 || points[i - 1].purge_on === 0)) {
        list.push({
          key: `purge-${p.timestamp_s}`,
          timestampS: p.timestamp_s,
          type: 'purge',
          airTempC: p.air_temp_c,
          bedTempC: p.bed_temp_c,
          rhPct: p.rh_pct,
          detail: '120 s Intake/Exhaust',
        });
      }
    }
    return list;
  }, [points]);

  const visibleEvents = useMemo(
    () => (filter === 'all' ? events : events.filter((e) => e.type === filter)),
    [events, filter]
  );

  return (
    <section
      aria-label={t.eventsTitle}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">
            {t.eventsTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">{t.eventsSub}</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
          {(['all', 'dose', 'purge'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-md px-2.5 py-1 transition ${
                filter === tab
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'all'
                ? `${events.length}`
                : tab === 'dose'
                  ? t.eventTypeDose
                  : t.eventTypePurge}
            </button>
          ))}
        </div>
      </div>

      {visibleEvents.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">{t.noEvents}</p>
      ) : (
        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2">{t.eventsColTime}</th>
                <th className="px-3 py-2">{t.eventsColType}</th>
                <th className="px-3 py-2 text-right">{t.eventsColAir}</th>
                <th className="px-3 py-2 text-right">{t.eventsColBed}</th>
                <th className="px-3 py-2 text-right">{t.eventsColRh}</th>
                <th className="px-3 py-2 text-right">{t.eventsColDetail}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {visibleEvents.map((ev) => (
                <tr
                  key={ev.key}
                  onClick={() => onJumpToTimestamp?.(ev.timestampS)}
                  className={`transition ${
                    onJumpToTimestamp ? 'cursor-pointer hover:bg-teal-50/40' : ''
                  }`}
                >
                  <td className="px-3 py-2 font-semibold text-slate-800">
                    {formatHourMinute(ev.timestampS)}
                  </td>
                  <td className="px-3 py-2 font-sans">
                    {ev.type === 'dose' ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <Droplets className="h-3 w-3" aria-hidden="true" />
                        {t.eventTypeDose}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                        <Wind className="h-3 w-3" aria-hidden="true" />
                        {t.eventTypePurge}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right text-teal-800">
                    {ev.airTempC.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-amber-800">
                    {ev.bedTempC.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-sky-800">{ev.rhPct.toFixed(1)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-slate-700">
                    {ev.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
