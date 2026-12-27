export type Language = 'en' | 'th';

export type DataSourceMode = 'demo' | 'live' | 'csv';

export type ThermalPresetKey = 'malting_18c' | 'ambient_25c';

export type DosingPhase = 'idle' | 'dosing' | 'air_purge' | 'cooldown' | 'safety_lockout';

export interface TelemetryPoint {
  timestamp_s: number;
  hours: number;
  air_temp_c: number;
  bed_temp_c: number;
  rh_pct: number;
  cooler_on: 0 | 1;
  purge_on: 0 | 1;
  dose_event_ml: number;
}

export interface Esp32StatusResponse {
  uptime_s: number;
  simulation_mode: boolean;
  preset: ThermalPresetKey;
  setpoint_c: number;
  hysteresis_band_c: number;
  air_temp_c: number;
  bed_temp_c: number;
  rh_pct: number;
  air_sensor_ok: boolean;
  bed_sensor_ok: boolean;
  cooler_on: boolean;
  heatsink_fan_on: boolean;
  purge_on: boolean;
  purge_remaining_s: number;
  next_purge_in_s: number;
  purge_count: number;
  dosing_phase: DosingPhase;
  pump_on: boolean;
  pump_safety_tripped: boolean;
  pump_flow_rate_ml_per_sec: number;
  total_dosed_ml: number;
  last_dose_ml: number;
  dose_count: number;
  sd_ready: boolean;
  logged_rows: number;
}

export interface TelemetrySummary {
  sampleCount: number;
  durationHours: number;
  airMeanC: number;
  airStdC: number;
  airMinC: number;
  airMaxC: number;
  bedMeanC: number;
  bedStdC: number;
  rhMeanPct: number;
  inBandPctAll: number;
  inBandPctSettled: number;
  coolerDutyPct: number;
  purgeEventCount: number;
  totalDosedMl: number;
  doseEventCount: number;
}

export interface CalibrationTrialRow {
  trial: number;
  weightG: number;
  volumeMl: number;
  flowMlPerSec: number;
  flowMlPerMin: number;
  deviationFromMeanPct: number;
}

export interface CalibrationResult {
  valid: boolean;
  trials: CalibrationTrialRow[];
  meanFlowMlPerSec: number;
  meanFlowMlPerMin: number;
  stdDevMlPerSec: number;
  cvPct: number;
  percentErrorVsRef: number;
  maxTrialErrorPct: number;
  doseDurationSec: number;
  recommendedTimeoutMs: number;
  configSnippet: string;
}
