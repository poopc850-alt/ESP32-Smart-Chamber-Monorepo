import type { TelemetryPoint, TelemetrySummary } from '../types/telemetry';

export const EXPECTED_CSV_HEADER =
  'timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml';

/**
 * Deterministic PRNG (Mulberry32) so Demo Mode produces reproducible,
 * publication-grade 72-hour telemetry curves across sessions and tests.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a realistic 72-hour malting chamber telemetry run logged every 5 minutes
 * (865 samples from t = 0 s to t = 259,200 s).
 *
 * Includes:
 * - Initial ~2-hour pulldown from Thai room ambient (25.6 °C) to target setpoint
 * - Tight closed-loop hysteresis control within setpoint ± 0.5 °C
 * - Germinating grain-bed core temperature (DS18B20) +0.25..0.42 °C above air temp
 * - Periodic 120-second CO2 air-rest purges every 3 hours (24 purges) with clear RH dips & thermal blips
 * - Three precision 10.0 mL GA3 casting spray events at 6h, 30h, and 54h (30.0 mL total)
 */
export function generateDemoMaltingRun(setpointC: 18 | 25 = 18): TelemetryPoint[] {
  const rand = createSeededRandom(setpointC === 18 ? 20261805 : 20262505);
  const totalHours = 72;
  const intervalSec = 300; // 5 minutes
  const totalSteps = (totalHours * 3600) / intervalSec; // 864 -> 865 rows including t=0
  const doseHours = new Set([6, 30, 54]);

  const points: TelemetryPoint[] = [];
  let airTemp = setpointC === 18 ? 25.6 : 28.4;
  let bedTemp = setpointC === 18 ? 25.8 : 28.6;
  let rh = 87.5;
  let coolerOn: 0 | 1 = 1;
  let settled = false;

  for (let step = 0; step <= totalSteps; step++) {
    const timestampS = step * intervalSec;
    const hours = Number((timestampS / 3600).toFixed(4));
    const isPurgeTick = step > 0 && timestampS % 10800 === 0; // Every 3 hours (10,800 s)
    const isDoseTick = Number.isInteger(hours) && doseHours.has(hours);
    const doseMl = isDoseTick ? 10.0 : 0.0;

    // Gentle diurnal tropical lab room temperature swing (27.5 °C night -> 30.8 °C afternoon)
    const ambientC = 29.1 + 1.6 * Math.sin(((hours - 8) / 24) * Math.PI * 2);

    if (!settled) {
      // Exponential pulldown from room ambient to setpoint over the first ~1.5-2 hours
      const pullRate = setpointC === 18 ? 0.16 : 0.22;
      airTemp += (setpointC - 0.1 - airTemp) * pullRate + (rand() - 0.5) * 0.08;
      coolerOn = 1;
      if (airTemp <= setpointC + 0.25) {
        settled = true;
      }
    } else {
      // Closed-loop hysteresis cycle inside setpoint ± 0.5 °C
      const leakStep = (ambientC - airTemp) * 0.022;
      const coolStep = coolerOn === 1 ? -0.34 : 0;
      const purgeThermalSpike = isPurgeTick ? 0.32 + rand() * 0.1 : 0;
      const sensorNoise = (rand() - 0.5) * 0.07;

      airTemp += leakStep + coolStep + purgeThermalSpike + sensorNoise;

      // Keep post-purge peak realistic and evaluate hysteresis thresholds
      if (airTemp >= setpointC + 0.45) {
        coolerOn = 1;
      } else if (airTemp <= setpointC - 0.42) {
        coolerOn = 0;
      }
      // Guard simulation step bounds cleanly around physical hysteresis limits
      const upperClamp = isPurgeTick ? setpointC + 0.62 : setpointC + 0.49;
      const lowerClamp = setpointC - 0.48;
      airTemp = Math.min(upperClamp, Math.max(lowerClamp, airTemp));
    }

    // Grain-bed core temperature lags chamber air + germination exothermic respiration warmth
    // Exothermic activity rises slightly during day 2-3 of malting germination
    const respirationHeat = 0.22 + 0.18 * (hours / totalHours);
    bedTemp += (airTemp + respirationHeat - bedTemp) * 0.28 + (rand() - 0.5) * 0.04;

    // Relative humidity: high 90-93% in closed chamber, distinct dip during 120s CO2 purge,
    // slight bump following 10.0 mL GA3 casting spray
    const targetRh = setpointC === 18 ? 91.6 : 89.2;
    rh += (targetRh - rh) * 0.38 + (rand() - 0.5) * 0.45;
    if (isPurgeTick) {
      rh -= 5.2 + rand() * 1.4;
    }
    if (isDoseTick) {
      rh += 2.1;
    }
    if (coolerOn === 1) {
      rh -= 0.35;
    }
    rh = Math.min(97.5, Math.max(76.0, rh));

    points.push({
      timestamp_s: timestampS,
      hours,
      air_temp_c: Number(airTemp.toFixed(2)),
      bed_temp_c: Number(bedTemp.toFixed(2)),
      rh_pct: Number(rh.toFixed(1)),
      cooler_on: coolerOn,
      purge_on: isPurgeTick ? 1 : 0,
      dose_event_ml: doseMl,
    });
  }

  return points;
}

export interface CsvParseResult {
  points: TelemetryPoint[];
  error?: string;
}

export function parseTelemetryCsv(csvText: string): CsvParseResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length < 2) {
    return { points: [], error: 'CSV file must contain a header row and at least one data row.' };
  }

  const header = lines[0].toLowerCase().replace(/\s+/g, '');
  if (header !== EXPECTED_CSV_HEADER) {
    return {
      points: [],
      error: `Unexpected CSV header "${lines[0]}". Expected "${EXPECTED_CSV_HEADER}".`,
    };
  }

  const points: TelemetryPoint[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length !== 7) {
      return { points: [], error: `Malformed CSV row at line ${i + 1}: expected 7 columns.` };
    }

    const timestamp_s = Number(cols[0]);
    const air_temp_c = Number(cols[1]);
    const bed_temp_c = Number(cols[2]);
    const rh_pct = Number(cols[3]);
    const coolerRaw = Number(cols[4]);
    const purgeRaw = Number(cols[5]);
    const dose_event_ml = Number(cols[6]);

    if (
      !Number.isFinite(timestamp_s) ||
      !Number.isFinite(air_temp_c) ||
      !Number.isFinite(bed_temp_c) ||
      !Number.isFinite(rh_pct) ||
      !Number.isFinite(coolerRaw) ||
      !Number.isFinite(purgeRaw) ||
      !Number.isFinite(dose_event_ml)
    ) {
      return { points: [], error: `Non-numeric value encountered at line ${i + 1}.` };
    }

    points.push({
      timestamp_s,
      hours: Number((timestamp_s / 3600).toFixed(4)),
      air_temp_c,
      bed_temp_c,
      rh_pct,
      cooler_on: coolerRaw > 0 ? 1 : 0,
      purge_on: purgeRaw > 0 ? 1 : 0,
      dose_event_ml,
    });
  }

  // Sort chronologically in case timestamps were appended out of order
  points.sort((a, b) => a.timestamp_s - b.timestamp_s);
  return { points };
}

export function exportTelemetryCsv(points: TelemetryPoint[]): string {
  const rows = points.map(
    (p) =>
      `${Math.round(p.timestamp_s)},${p.air_temp_c.toFixed(2)},${p.bed_temp_c.toFixed(2)},${p.rh_pct.toFixed(1)},${p.cooler_on},${p.purge_on},${p.dose_event_ml.toFixed(2)}`
  );
  return [EXPECTED_CSV_HEADER, ...rows].join('\n') + '\n';
}

function meanAndSampleStd(values: number[]): { mean: number; std: number } {
  if (values.length === 0) return { mean: 0, std: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  if (values.length < 2) return { mean, std: 0 };
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / (values.length - 1);
  return { mean, std: Math.sqrt(variance) };
}

export function computeTelemetrySummary(
  points: TelemetryPoint[],
  setpointC: number,
  bandC = 0.5
): TelemetrySummary {
  if (points.length === 0) {
    return {
      sampleCount: 0,
      durationHours: 0,
      airMeanC: 0,
      airStdC: 0,
      airMinC: 0,
      airMaxC: 0,
      bedMeanC: 0,
      bedStdC: 0,
      rhMeanPct: 0,
      inBandPctAll: 0,
      inBandPctSettled: 0,
      coolerDutyPct: 0,
      purgeEventCount: 0,
      totalDosedMl: 0,
      doseEventCount: 0,
    };
  }

  const firstTs = points[0].timestamp_s;
  const lastTs = points[points.length - 1].timestamp_s;
  const durationHours = Math.max(0, (lastTs - firstTs) / 3600);

  // Use settled points (> 2h) for steady-state mean/SD when dataset spans > 4 hours
  const settledCutoffS = firstTs + 7200;
  const settledPoints =
    durationHours > 4 ? points.filter((p) => p.timestamp_s >= settledCutoffS) : points;
  const statPoints = settledPoints.length > 0 ? settledPoints : points;

  const airStats = meanAndSampleStd(statPoints.map((p) => p.air_temp_c));
  const bedStats = meanAndSampleStd(statPoints.map((p) => p.bed_temp_c));
  const rhStats = meanAndSampleStd(points.map((p) => p.rh_pct));

  let airMinC = Infinity;
  let airMaxC = -Infinity;
  let inBandAll = 0;
  let coolerOnCount = 0;
  let purgeEventCount = 0;
  let totalDosedMl = 0;
  let doseEventCount = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.air_temp_c < airMinC) airMinC = p.air_temp_c;
    if (p.air_temp_c > airMaxC) airMaxC = p.air_temp_c;
    if (Math.abs(p.air_temp_c - setpointC) <= bandC) inBandAll++;
    if (p.cooler_on === 1) coolerOnCount++;
    if (p.purge_on === 1 && (i === 0 || points[i - 1].purge_on === 0)) {
      purgeEventCount++;
    }
    if (p.dose_event_ml > 0) {
      totalDosedMl += p.dose_event_ml;
      doseEventCount++;
    }
  }

  const inBandSettled = statPoints.filter(
    (p) => Math.abs(p.air_temp_c - setpointC) <= bandC
  ).length;

  return {
    sampleCount: points.length,
    durationHours,
    airMeanC: airStats.mean,
    airStdC: airStats.std,
    airMinC,
    airMaxC,
    bedMeanC: bedStats.mean,
    bedStdC: bedStats.std,
    rhMeanPct: rhStats.mean,
    inBandPctAll: (inBandAll / points.length) * 100,
    inBandPctSettled: (inBandSettled / statPoints.length) * 100,
    coolerDutyPct: (coolerOnCount / points.length) * 100,
    purgeEventCount,
    totalDosedMl,
    doseEventCount,
  };
}

export function formatHourMinute(timestampS: number): string {
  const totalMinutes = Math.max(0, Math.floor(timestampS / 60));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}h`;
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}
