#pragma once

#include <stdint.h>
#include "chamber_types.h"

namespace chamber {

struct DosingConfig {
    float    flowRateMlPerSec = 1.25f;   // Calibrated gravimetric flow rate (mL/s)
    float    defaultVolumeMl  = 10.0f;   // Target GA3 precision dose (mL)
    float    minVolumeMl      = 0.5f;
    float    maxVolumeMl      = 25.0f;
    uint32_t airPurgeMs       = 3000UL;  // Brief post-dose air-purge / mist dispersion
    uint32_t cooldownMs       = 5000UL;  // Inter-dose minimum lockout
    uint32_t maxOnTimeoutMs   = 15000UL; // Independent HARD safety cutoff timeout
};

class DosingController {
public:
    explicit DosingController(const DosingConfig& cfg = DosingConfig{});

    // Trigger a precision volumetric GA3 dose (default 10.0 mL) followed by air-purge
    bool startDose(float volumeMl, uint32_t nowMs);
    bool startDefaultDose(uint32_t nowMs) { return startDose(cfg_.defaultVolumeMl, nowMs); }

    // Trigger an exact timed run (e.g. 10.0 s) for 5-trial gravimetric calibration
    bool startCalibrationRun(uint32_t durationMs, uint32_t nowMs);

    // Non-blocking tick — call on every loop() iteration
    void update(uint32_t nowMs);

    // Independent hard safety watchdog check: call with actual pump output state
    // (or pass isPumpOn()) to guarantee the pump can NEVER stick energized past
    // maxOnTimeoutMs even if a state transition were corrupted or stalled.
    void enforceHardSafetyCutoff(uint32_t nowMs, bool physicalPumpActive);

    // Immediately abort any active dose and enter safety lockout
    void emergencyStop();

    // Clear safety lockout after operator verifies hardware/tubing
    void resetSafetyLockout();

    // Compute duration in ms for a target volume using calibrated flow rate
    uint32_t computeDurationMs(float volumeMl) const;

    // Update calibration flow rate at runtime (e.g. during bench testing)
    bool setFlowRate(float mlPerSec);

    // Returns accumulated completed GA3 dose volume since last CSV log and resets it
    float consumePendingLogDoseMl();

    DosingPhase phase() const { return phase_; }
    bool isPumpOn() const { return pumpEnergized_ && !safetyTripped_; }
    bool isAirPurgeFanRequested() const { return (phase_ == DosingPhase::AIR_PURGE); }
    bool isSafetyTripped() const { return safetyTripped_; }
    bool isCalibrationRun() const { return calibrationRun_; }

    float flowRateMlPerSec() const { return cfg_.flowRateMlPerSec; }
    float totalDosedMl() const { return totalDosedMl_; }
    float lastDoseMl() const { return lastDoseMl_; }
    uint32_t doseCount() const { return doseCount_; }
    uint32_t activeTargetDurationMs() const { return targetPumpDurationMs_; }

private:
    void tripSafetyCutoff();

    DosingConfig cfg_;
    DosingPhase  phase_                = DosingPhase::IDLE;
    bool         pumpEnergized_        = false;
    bool         safetyTripped_        = false;
    bool         calibrationRun_       = false;
    uint32_t     phaseStartMs_         = 0;
    uint32_t     targetPumpDurationMs_ = 0;

    // Independent hardware watchdog timer tracking continuous pump ON duration
    bool         watchdogTracking_     = false;
    uint32_t     watchdogOnStartMs_    = 0;

    float        activeVolumeMl_       = 0.0f;
    float        totalDosedMl_         = 0.0f;
    float        lastDoseMl_           = 0.0f;
    float        pendingLogDoseMl_     = 0.0f;
    uint32_t     doseCount_            = 0;
};

}  // namespace chamber
