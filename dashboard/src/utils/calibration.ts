import type { CalibrationResult, CalibrationTrialRow } from '../types/telemetry';

export interface CalibrationInputs {
  weightsG: number[];
  durationSec: number;
  targetDoseMl: number;
  referenceFlowMlPerSec: number;
  waterDensityGPerMl: number;
}

/**
 * Computes gravimetric peristaltic pump calibration metrics from 5 water weighings
 * dispensed over a fixed duration (default 10.0 s).
 */
export function computePumpCalibration(inputs: CalibrationInputs): CalibrationResult {
  const { weightsG, durationSec, targetDoseMl, referenceFlowMlPerSec, waterDensityGPerMl } = inputs;

  const invalid =
    weightsG.length !== 5 ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0 ||
    !Number.isFinite(targetDoseMl) ||
    targetDoseMl <= 0 ||
    !Number.isFinite(waterDensityGPerMl) ||
    waterDensityGPerMl <= 0 ||
    weightsG.some((w) => !Number.isFinite(w) || w <= 0);

  if (invalid) {
    return {
      valid: false,
      trials: [],
      meanFlowMlPerSec: 0,
      meanFlowMlPerMin: 0,
      stdDevMlPerSec: 0,
      cvPct: 0,
      percentErrorVsRef: 0,
      maxTrialErrorPct: 0,
      doseDurationSec: 0,
      recommendedTimeoutMs: 15000,
      configSnippet: '// Enter 5 valid positive gravimetric water weights (g)',
    };
  }

  const rawRates = weightsG.map((w) => {
    const volumeMl = w / waterDensityGPerMl;
    const flowMlPerSec = volumeMl / durationSec;
    return { weightG: w, volumeMl, flowMlPerSec };
  });

  const meanFlowMlPerSec =
    rawRates.reduce((sum, item) => sum + item.flowMlPerSec, 0) / rawRates.length;
  const meanFlowMlPerMin = meanFlowMlPerSec * 60;

  const variance =
    rawRates.reduce((sum, item) => {
      const diff = item.flowMlPerSec - meanFlowMlPerSec;
      return sum + diff * diff;
    }, 0) /
    (rawRates.length - 1);
  const stdDevMlPerSec = Math.sqrt(variance);
  const cvPct = meanFlowMlPerSec > 0 ? (stdDevMlPerSec / meanFlowMlPerSec) * 100 : 0;

  const trials: CalibrationTrialRow[] = rawRates.map((item, idx) => ({
    trial: idx + 1,
    weightG: item.weightG,
    volumeMl: item.volumeMl,
    flowMlPerSec: item.flowMlPerSec,
    flowMlPerMin: item.flowMlPerSec * 60,
    deviationFromMeanPct: ((item.flowMlPerSec - meanFlowMlPerSec) / meanFlowMlPerSec) * 100,
  }));

  const maxTrialErrorPct = Math.max(
    ...trials.map((t) => Math.abs(t.deviationFromMeanPct))
  );

  const percentErrorVsRef =
    Number.isFinite(referenceFlowMlPerSec) && referenceFlowMlPerSec > 0
      ? (Math.abs(meanFlowMlPerSec - referenceFlowMlPerSec) / referenceFlowMlPerSec) * 100
      : maxTrialErrorPct;

  const doseDurationSec = targetDoseMl / meanFlowMlPerSec;
  // Recommended hard safety cutoff: 1.5x exact dose time rounded up to nearest second, min 12s
  const safetySeconds = Math.ceil(Number((doseDurationSec * 1.5).toFixed(6)));
  const recommendedTimeoutMs = Math.max(12000, safetySeconds * 1000);

  const formattedRate = meanFlowMlPerSec.toFixed(4);
  const configSnippet = [
    `// Gravimetric calibration (5 trials x ${durationSec.toFixed(1)} s, CV = ${cvPct.toFixed(2)}%, Err = ${percentErrorVsRef.toFixed(2)}%)`,
    `#define PUMP_FLOW_RATE_ML_PER_SEC ${formattedRate}f  // ${meanFlowMlPerMin.toFixed(2)} mL/min -> ${targetDoseMl.toFixed(1)} mL in ${doseDurationSec.toFixed(2)} s`,
    `constexpr uint32_t PUMP_MAX_ON_TIMEOUT_MS = ${recommendedTimeoutMs}UL;`,
  ].join('\n');

  return {
    valid: true,
    trials,
    meanFlowMlPerSec,
    meanFlowMlPerMin,
    stdDevMlPerSec,
    cvPct,
    percentErrorVsRef,
    maxTrialErrorPct,
    doseDurationSec,
    recommendedTimeoutMs,
    configSnippet,
  };
}
