#pragma once

#include <stddef.h>
#include <stdint.h>

namespace chamber {

enum class ThermalPreset : uint8_t {
    MALTING_18C = 0,
    AMBIENT_25C = 1
};

enum class DosingPhase : uint8_t {
    IDLE = 0,
    DOSING = 1,
    AIR_PURGE = 2,
    COOLDOWN = 3,
    SAFETY_LOCKOUT = 4
};

struct SensorReading {
    float    airTempC    = 0.0f;
    float    bedTempC    = 0.0f;
    float    rhPct       = 0.0f;
    bool     airValid    = false;
    bool     bedValid    = false;
    uint32_t timestampMs = 0;
};

struct TelemetryRow {
    uint32_t timestampS   = 0;
    float    airTempC     = 0.0f;
    float    bedTempC     = 0.0f;
    float    rhPct        = 0.0f;
    bool     coolerOn     = false;
    bool     purgeOn      = false;
    float    doseEventMl  = 0.0f;
};

struct ChamberStatus {
    uint32_t      uptimeS               = 0;
    bool          simulationMode        = false;
    ThermalPreset preset                = ThermalPreset::MALTING_18C;
    float         setpointC             = 18.0f;
    float         hysteresisBandC       = 0.5f;
    float         airTempC              = 0.0f;
    float         bedTempC              = 0.0f;
    float         rhPct                 = 0.0f;
    bool          airSensorOk           = false;
    bool          bedSensorOk           = false;
    bool          coolerOn              = false;
    bool          heatsinkFanOn         = false;
    bool          purgeOn               = false;
    uint32_t      purgeRemainingS       = 0;
    uint32_t      nextPurgeInS          = 0;
    uint32_t      purgeCount            = 0;
    DosingPhase   dosingPhase           = DosingPhase::IDLE;
    bool          pumpOn                = false;
    bool          pumpSafetyTripped     = false;
    float         pumpFlowRateMlPerSec  = 1.25f;
    float         totalDosedMl          = 0.0f;
    float         lastDoseMl            = 0.0f;
    uint32_t      doseCount             = 0;
    bool          sdReady               = false;
    uint32_t      loggedRows            = 0;
};

inline const char* presetName(ThermalPreset preset) {
    return (preset == ThermalPreset::MALTING_18C) ? "malting_18c" : "ambient_25c";
}

inline const char* dosingPhaseName(DosingPhase phase) {
    switch (phase) {
        case DosingPhase::IDLE:           return "idle";
        case DosingPhase::DOSING:         return "dosing";
        case DosingPhase::AIR_PURGE:      return "air_purge";
        case DosingPhase::COOLDOWN:       return "cooldown";
        case DosingPhase::SAFETY_LOCKOUT: return "safety_lockout";
    }
    return "unknown";
}

}  // namespace chamber
