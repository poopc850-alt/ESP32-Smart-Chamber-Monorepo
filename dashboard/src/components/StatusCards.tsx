import {
  Thermometer,
  Sprout,
  Droplets,
  ShieldCheck,
  ShieldAlert,
  Snowflake,
  Wind,
  Gauge,
} from 'lucide-react';
import type { DosingPhase } from '../types/telemetry';
import type { TranslationBundle } from '../i18n/translations';
import { formatCountdown } from '../utils/telemetry';

export interface LiveCardSnapshot {
  airTempC: number;
  bedTempC: number;
  rhPct: number;
  setpointC: number;
  hysteresisBandC: number;
  airSensorOk: boolean;
  bedSensorOk: boolean;
  coolerOn: boolean;
  purgeOn: boolean;
  dosingPhase: DosingPhase;
  pumpOn: boolean;
  pumpSafetyTripped: boolean;
  totalDosedMl: number;
  nextPurgeInS: number;
  purgeCount: number;
}

interface StatusCardsProps {
  t: TranslationBundle;
  snapshot: LiveCardSnapshot;
}

export function StatusCards({ t, snapshot }: StatusCardsProps) {
  const airDelta = snapshot.airTempC - snapshot.setpointC;
  const inBand = Math.abs(airDelta) <= snapshot.hysteresisBandC;
  const bedAirGradient = snapshot.bedTempC - snapshot.airTempC;
  const rhOptimal = snapshot.rhPct >= 85 && snapshot.rhPct <= 95;

  const dosingLabel = (() => {
    switch (snapshot.dosingPhase) {
      case 'dosing':
        return t.stateDosing;
      case 'air_purge':
        return t.stateAirPurge;
      case 'cooldown':
        return t.stateCooldown;
      case 'safety_lockout':
        return t.stateSafetyLock;
      default:
        return t.stateIdle;
    }
  })();

  return (
    <section
      aria-label="Live telemetry status cards"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1: Chamber Air Temp (SHT31) */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {t.kpiAirTemp}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">{t.kpiAirSensor}</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Thermometer className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-1.5">
          <span
            className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums"
            data-testid="kpi-air-temp"
          >
            {snapshot.airTempC.toFixed(2)}
          </span>
          <span className="font-mono text-base font-semibold text-slate-500">°C</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${
              inBand ? 'bg-teal-50 text-teal-800' : 'bg-amber-50 text-amber-800'
            }`}
          >
            {inBand ? t.inBand : t.outOfBand}
          </span>
          <span className="font-mono text-[11px] text-slate-600 tabular-nums">
            {airDelta >= 0 ? '+' : ''}
            {airDelta.toFixed(2)} °C {t.deltaFromSetpoint} ({snapshot.setpointC.toFixed(1)})
          </span>
        </div>
      </article>

      {/* Card 2: Grain-Bed Core Temp (DS18B20) */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {t.kpiBedTemp}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">{t.kpiBedSensor}</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Sprout className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-1.5">
          <span
            className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums"
            data-testid="kpi-bed-temp"
          >
            {snapshot.bedTempC.toFixed(2)}
          </span>
          <span className="font-mono text-base font-semibold text-slate-500">°C</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${
              snapshot.bedSensorOk
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {snapshot.bedSensorOk ? t.sensorOk : t.sensorFault}
          </span>
          <span className="font-mono text-[11px] text-slate-600 tabular-nums">
            {t.airBedGradient}: {bedAirGradient >= 0 ? '+' : ''}
            {bedAirGradient.toFixed(2)} °C
          </span>
        </div>
      </article>

      {/* Card 3: Relative Humidity (SHT31) */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {t.kpiHumidity}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">{t.kpiHumidityRange}</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
            <Droplets className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-1.5">
          <span
            className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums"
            data-testid="kpi-humidity"
          >
            {snapshot.rhPct.toFixed(1)}
          </span>
          <span className="font-mono text-base font-semibold text-slate-500">% RH</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${
              rhOptimal ? 'bg-sky-50 text-sky-800' : 'bg-indigo-50 text-indigo-800'
            }`}
          >
            {rhOptimal ? t.optimalZone : t.monitoringZone}
          </span>
          <span className="font-mono text-[11px] text-slate-600 tabular-nums">
            {t.totalDosed}: {snapshot.totalDosedMl.toFixed(1)} mL
          </span>
        </div>
      </article>

      {/* Card 4: Actuators & Hard Safety Cutoff */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {t.kpiActuators}
          </p>
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              snapshot.pumpSafetyTripped
                ? 'bg-red-50 text-red-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {snapshot.pumpSafetyTripped ? (
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
        </div>

        <dl className="mt-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <dt className="flex items-center gap-1.5 text-slate-600">
              <Snowflake className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              {t.coolerLabel}
            </dt>
            <dd
              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                snapshot.coolerOn
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {snapshot.coolerOn ? t.stateOn : t.stateOff}
            </dd>
          </div>

          <div className="flex items-center justify-between">
            <dt className="flex items-center gap-1.5 text-slate-600">
              <Wind className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              {t.purgeLabel}
            </dt>
            <dd className="flex items-center gap-1.5">
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  snapshot.purgeOn
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {snapshot.purgeOn ? t.stateActive : t.stateIdle}
              </span>
            </dd>
          </div>

          <div className="flex items-center justify-between">
            <dt className="flex items-center gap-1.5 text-slate-600">
              <Gauge className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              {t.pumpLabel}
            </dt>
            <dd
              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                snapshot.pumpSafetyTripped
                  ? 'bg-red-600 text-white'
                  : snapshot.pumpOn
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {dosingLabel}
            </dd>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-2">
            <dt className="text-[11px] text-slate-500">{t.safetyCutoffLabel}</dt>
            <dd
              className={`font-mono text-[11px] font-semibold ${
                snapshot.pumpSafetyTripped ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {snapshot.pumpSafetyTripped
                ? t.safetyTripped
                : `${t.safetyArmed} · ${t.nextPurgeIn} ${formatCountdown(snapshot.nextPurgeInS)}`}
            </dd>
          </div>
        </dl>
      </article>
    </section>
  );
}
