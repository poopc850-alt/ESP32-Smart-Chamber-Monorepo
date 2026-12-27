import { useMemo, useState } from 'react';
import { Scale, Copy, Check, RotateCcw, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations';
import { computePumpCalibration } from '../utils/calibration';

interface PumpCalibrationCalculatorProps {
  t: TranslationBundle;
}

const SAMPLE_WEIGHTS = ['12.48', '12.54', '12.45', '12.51', '12.52'];

export function PumpCalibrationCalculator({ t }: PumpCalibrationCalculatorProps) {
  const [weights, setWeights] = useState<string[]>(SAMPLE_WEIGHTS);
  const [durationSec, setDurationSec] = useState<string>('10.0');
  const [targetDoseMl, setTargetDoseMl] = useState<string>('10.0');
  const [refFlowMlPerSec, setRefFlowMlPerSec] = useState<string>('1.2500');
  const [waterDensity, setWaterDensity] = useState<string>('0.9982');
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () =>
      computePumpCalibration({
        weightsG: weights.map((w) => Number.parseFloat(w)),
        durationSec: Number.parseFloat(durationSec),
        targetDoseMl: Number.parseFloat(targetDoseMl),
        referenceFlowMlPerSec: Number.parseFloat(refFlowMlPerSec),
        waterDensityGPerMl: Number.parseFloat(waterDensity),
      }),
    [weights, durationSec, targetDoseMl, refFlowMlPerSec, waterDensity]
  );

  const handleWeightChange = (idx: number, val: string) => {
    setWeights((prev) => prev.map((item, i) => (i === idx ? val : item)));
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(result.configSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API unavailable
      setCopied(false);
    }
  };

  const precisionPassed = result.valid && result.percentErrorVsRef <= 2.0 && result.cvPct <= 2.0;

  return (
    <section
      id="pump-calibration"
      aria-label={t.calSectionTitle}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              {t.calSectionTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">{t.calSectionSub}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="cal-load-sample-btn"
            type="button"
            onClick={() => {
              setWeights(SAMPLE_WEIGHTS);
              setDurationSec('10.0');
              setTargetDoseMl('10.0');
              setRefFlowMlPerSec('1.2500');
              setWaterDensity('0.9982');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            {t.calLoadSample}
          </button>
          <button
            id="cal-clear-btn"
            type="button"
            onClick={() => setWeights(['', '', '', '', ''])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.calClear}
          </button>
        </div>
      </div>

      <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
        {t.calProtocolNote}
      </p>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 5-Trial Weight Inputs & Parameters */}
        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5 lg:grid-cols-1">
            {weights.map((val, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2"
              >
                <label
                  htmlFor={`cal-weight-${idx + 1}`}
                  className="text-xs font-semibold text-slate-700"
                >
                  {t.calTrialLabel} #{idx + 1} (g)
                </label>
                <input
                  id={`cal-weight-${idx + 1}`}
                  type="number"
                  step="0.01"
                  min="0"
                  value={val}
                  onChange={(e) => handleWeightChange(idx, e.target.value)}
                  placeholder="12.50"
                  className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="cal-duration-input"
                className="block text-[11px] font-semibold text-slate-600"
              >
                {t.calDurationLabel}
              </label>
              <input
                id="cal-duration-input"
                type="number"
                step="0.1"
                min="0.5"
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cal-target-dose-input"
                className="block text-[11px] font-semibold text-slate-600"
              >
                {t.calTargetDoseLabel}
              </label>
              <input
                id="cal-target-dose-input"
                type="number"
                step="0.5"
                min="0.5"
                value={targetDoseMl}
                onChange={(e) => setTargetDoseMl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cal-ref-flow-input"
                className="block text-[11px] font-semibold text-slate-600"
              >
                {t.calRefFlowLabel}
              </label>
              <input
                id="cal-ref-flow-input"
                type="number"
                step="0.01"
                min="0"
                value={refFlowMlPerSec}
                onChange={(e) => setRefFlowMlPerSec(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cal-density-select"
                className="block text-[11px] font-semibold text-slate-600"
              >
                {t.calDensityLabel}
              </label>
              <select
                id="cal-density-select"
                value={waterDensity}
                onChange={(e) => setWaterDensity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="0.9982">0.9982 (20 °C DI H2O)</option>
                <option value="0.9970">0.9970 (25 °C DI H2O)</option>
                <option value="1.0000">1.0000 (Ideal 1 g/mL)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Right: Computed Metrics, Trial Table & config.h Constant */}
        <div className="space-y-4 lg:col-span-7">
          {!result.valid ? (
            <div className="flex h-full min-h-[240px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
              {t.calEnterValid}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
                  <div className="text-[11px] font-semibold text-teal-800">
                    {t.calMeanFlow}
                  </div>
                  <div
                    className="mt-1 font-mono text-xl font-bold text-teal-950 tabular-nums"
                    data-testid="cal-mean-flow"
                  >
                    {result.meanFlowMlPerSec.toFixed(4)} <span className="text-xs font-medium">mL/s</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-teal-700 tabular-nums">
                    {result.meanFlowMlPerMin.toFixed(2)} mL/min
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-600">
                    {t.calPercentError}
                  </div>
                  <div
                    className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
                    data-testid="cal-percent-error"
                  >
                    {result.percentErrorVsRef.toFixed(2)}%
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold">
                    {precisionPassed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.calGradePass}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.calGradeCheck}
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-600">
                    {t.calDoseTime}
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {result.doseDurationSec.toFixed(2)} <span className="text-xs font-medium">s</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                    {t.calStdDevCv}: ±{result.stdDevMlPerSec.toFixed(4)} ({result.cvPct.toFixed(2)}%)
                  </div>
                </div>
              </div>

              {/* Per-trial breakdown table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead className="bg-slate-50 font-sans text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">{t.calTableTrial}</th>
                      <th className="px-3 py-2 text-right">{t.calTableWeight}</th>
                      <th className="px-3 py-2 text-right">{t.calTableVol}</th>
                      <th className="px-3 py-2 text-right">{t.calTableRate}</th>
                      <th className="px-3 py-2 text-right">{t.calTableDev}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {result.trials.map((row) => (
                      <tr key={row.trial} className="hover:bg-slate-50/70">
                        <td className="px-3 py-1.5 font-semibold text-slate-700">#{row.trial}</td>
                        <td className="px-3 py-1.5 text-right text-slate-800">{row.weightG.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right text-slate-800">{row.volumeMl.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold text-teal-800">
                          {row.flowMlPerSec.toFixed(4)}
                        </td>
                        <td
                          className={`px-3 py-1.5 text-right ${
                            Math.abs(row.deviationFromMeanPct) <= 1.5
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {row.deviationFromMeanPct >= 0 ? '+' : ''}
                          {row.deviationFromMeanPct.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Ready-to-Paste config.h Constant Box */}
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3.5 py-2">
                  <span className="font-mono text-[11px] font-semibold text-slate-300">
                    {t.calSnippetTitle}
                  </span>
                  <button
                    id="cal-copy-snippet-btn"
                    type="button"
                    onClick={() => void handleCopySnippet()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-teal-500"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t.calCopiedBtn}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        {t.calCopyBtn}
                      </>
                    )}
                  </button>
                </div>
                <pre
                  className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-emerald-300"
                  data-testid="cal-config-snippet"
                >
                  <code>{result.configSnippet}</code>
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
