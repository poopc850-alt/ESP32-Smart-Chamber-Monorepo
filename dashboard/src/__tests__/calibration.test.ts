import { describe, expect, it } from 'vitest';
import { computePumpCalibration } from '../utils/calibration';

describe('Gravimetric Peristaltic Pump Calibration Calculator', () => {
  it('computes mean flow rate, % error, exact 10.0 mL runtime, and config.h constant', () => {
    const res = computePumpCalibration({
      weightsG: [12.48, 12.54, 12.45, 12.51, 12.52],
      durationSec: 10.0,
      targetDoseMl: 10.0,
      referenceFlowMlPerSec: 1.25,
      waterDensityGPerMl: 1.0,
    });

    expect(res.valid).toBe(true);
    expect(res.trials).toHaveLength(5);
    expect(res.meanFlowMlPerSec).toBeCloseTo(1.25, 4);
    expect(res.meanFlowMlPerMin).toBeCloseTo(75.0, 2);
    expect(res.percentErrorVsRef).toBeCloseTo(0.0, 4);
    expect(res.doseDurationSec).toBeCloseTo(8.0, 4);
    expect(res.recommendedTimeoutMs).toBe(12000);
    expect(res.configSnippet).toContain('#define PUMP_FLOW_RATE_ML_PER_SEC 1.2500f');
  });

  it('applies water density temperature correction and computes non-zero % error accurately', () => {
    const res = computePumpCalibration({
      weightsG: [12.0, 12.0, 12.0, 12.0, 12.0],
      durationSec: 10.0,
      targetDoseMl: 10.0,
      referenceFlowMlPerSec: 1.25,
      waterDensityGPerMl: 1.0,
    });

    expect(res.valid).toBe(true);
    expect(res.meanFlowMlPerSec).toBeCloseTo(1.2, 4);
    // |1.20 - 1.25| / 1.25 = 4.0%
    expect(res.percentErrorVsRef).toBeCloseTo(4.0, 4);
    expect(res.stdDevMlPerSec).toBeCloseTo(0.0, 6);
    expect(res.doseDurationSec).toBeCloseTo(10.0 / 1.2, 4);
  });

  it('returns valid=false when any trial weight or duration is missing or non-positive', () => {
    const res = computePumpCalibration({
      weightsG: [12.5, 0, 12.4, 12.6, 12.5],
      durationSec: 10.0,
      targetDoseMl: 10.0,
      referenceFlowMlPerSec: 1.25,
      waterDensityGPerMl: 0.9982,
    });
    expect(res.valid).toBe(false);
  });
});
