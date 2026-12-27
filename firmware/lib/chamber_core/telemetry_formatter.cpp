#include "telemetry_formatter.h"

#include <cstdio>

namespace chamber {

int formatCsvRow(const TelemetryRow& row, char* outBuf, size_t outSize) {
    if (outBuf == nullptr || outSize == 0) {
        return 0;
    }
    return std::snprintf(
        outBuf,
        outSize,
        "%lu,%.2f,%.2f,%.1f,%d,%d,%.2f",
        static_cast<unsigned long>(row.timestampS),
        static_cast<double>(row.airTempC),
        static_cast<double>(row.bedTempC),
        static_cast<double>(row.rhPct),
        row.coolerOn ? 1 : 0,
        row.purgeOn ? 1 : 0,
        static_cast<double>(row.doseEventMl)
    );
}

int formatStatusJson(const ChamberStatus& s, char* outBuf, size_t outSize) {
    if (outBuf == nullptr || outSize == 0) {
        return 0;
    }
    return std::snprintf(
        outBuf,
        outSize,
        "{"
        "\"uptime_s\":%lu,"
        "\"simulation_mode\":%s,"
        "\"preset\":\"%s\","
        "\"setpoint_c\":%.2f,"
        "\"hysteresis_band_c\":%.2f,"
        "\"air_temp_c\":%.2f,"
        "\"bed_temp_c\":%.2f,"
        "\"rh_pct\":%.1f,"
        "\"air_sensor_ok\":%s,"
        "\"bed_sensor_ok\":%s,"
        "\"cooler_on\":%s,"
        "\"heatsink_fan_on\":%s,"
        "\"purge_on\":%s,"
        "\"purge_remaining_s\":%lu,"
        "\"next_purge_in_s\":%lu,"
        "\"purge_count\":%lu,"
        "\"dosing_phase\":\"%s\","
        "\"pump_on\":%s,"
        "\"pump_safety_tripped\":%s,"
        "\"pump_flow_rate_ml_per_sec\":%.4f,"
        "\"total_dosed_ml\":%.2f,"
        "\"last_dose_ml\":%.2f,"
        "\"dose_count\":%lu,"
        "\"sd_ready\":%s,"
        "\"logged_rows\":%lu"
        "}",
        static_cast<unsigned long>(s.uptimeS),
        s.simulationMode ? "true" : "false",
        presetName(s.preset),
        static_cast<double>(s.setpointC),
        static_cast<double>(s.hysteresisBandC),
        static_cast<double>(s.airTempC),
        static_cast<double>(s.bedTempC),
        static_cast<double>(s.rhPct),
        s.airSensorOk ? "true" : "false",
        s.bedSensorOk ? "true" : "false",
        s.coolerOn ? "true" : "false",
        s.heatsinkFanOn ? "true" : "false",
        s.purgeOn ? "true" : "false",
        static_cast<unsigned long>(s.purgeRemainingS),
        static_cast<unsigned long>(s.nextPurgeInS),
        static_cast<unsigned long>(s.purgeCount),
        dosingPhaseName(s.dosingPhase),
        s.pumpOn ? "true" : "false",
        s.pumpSafetyTripped ? "true" : "false",
        static_cast<double>(s.pumpFlowRateMlPerSec),
        static_cast<double>(s.totalDosedMl),
        static_cast<double>(s.lastDoseMl),
        static_cast<unsigned long>(s.doseCount),
        s.sdReady ? "true" : "false",
        static_cast<unsigned long>(s.loggedRows)
    );
}

}  // namespace chamber
