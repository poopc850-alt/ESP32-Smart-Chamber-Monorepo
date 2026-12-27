import { describe, expect, it } from 'vitest';
import {
  computeTelemetrySummary,
  EXPECTED_CSV_HEADER,
  exportTelemetryCsv,
  generateDemoMaltingRun,
  parseTelemetryCsv,
} from '../utils/telemetry';

describe('Telemetry Demo Generator & MicroSD CSV Parser', () => {
  it('generates a 72-hour 5-minute demo run with 18.0 ± 0.5 °C stability, 24 purges, and 3×10 mL GA3 doses', () => {
    const points = generateDemoMaltingRun(18);
    expect(points.length).toBe(865); // 0h to 72h inclusive @ 5-min step
    expect(points[0].timestamp_s).toBe(0);
    expect(points[points.length - 1].timestamp_s).toBe(72 * 3600);

    const summary = computeTelemetrySummary(points, 18.0, 0.5);
    expect(summary.durationHours).toBe(72);
    expect(summary.airMeanC).toBeGreaterThan(17.7);
    expect(summary.airMeanC).toBeLessThan(18.3);
    expect(summary.inBandPctSettled).toBeGreaterThan(90);
    expect(summary.purgeEventCount).toBe(24);
    expect(summary.doseEventCount).toBe(3);
    expect(summary.totalDosedMl).toBeCloseTo(30.0, 4);
  });

  it('generates an ambient-comparison 25.0 ± 0.5 °C demo run cleanly', () => {
    const points = generateDemoMaltingRun(25);
    const summary = computeTelemetrySummary(points, 25.0, 0.5);
    expect(summary.airMeanC).toBeGreaterThan(24.7);
    expect(summary.airMeanC).toBeLessThan(25.3);
    expect(summary.inBandPctSettled).toBeGreaterThan(90);
  });

  it('round-trips MicroSD CSV export and parse with exact 7-column firmware schema', () => {
    const demo = generateDemoMaltingRun(18).slice(0, 40);
    const csv = exportTelemetryCsv(demo);
    expect(csv.startsWith(EXPECTED_CSV_HEADER + '\n')).toBe(true);

    const parsed = parseTelemetryCsv(csv);
    expect(parsed.error).toBeUndefined();
    expect(parsed.points.length).toBe(40);
    expect(parsed.points[0].timestamp_s).toBe(demo[0].timestamp_s);
    expect(parsed.points[39].air_temp_c).toBeCloseTo(demo[39].air_temp_c, 2);
  });

  it('rejects malformed CSV headers and non-numeric values gracefully', () => {
    const badHeader = parseTelemetryCsv('wrong,cols\n1,2');
    expect(badHeader.error).toBeDefined();
    expect(badHeader.points).toHaveLength(0);

    const badRow = parseTelemetryCsv(
      `${EXPECTED_CSV_HEADER}\n0,18.1,18.4,91.0,1,0,0\n300,NaN,18.3,91.0,0,0,0`
    );
    expect(badRow.error).toBeDefined();
    expect(badRow.points).toHaveLength(0);
  });
});
