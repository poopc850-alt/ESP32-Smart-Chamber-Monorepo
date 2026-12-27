#include "dosing_controller.h"

#include <cmath>

namespace chamber {

DosingController::DosingController(const DosingConfig& cfg) : cfg_(cfg) {}

uint32_t DosingController::computeDurationMs(float volumeMl) const {
    if (cfg_.flowRateMlPerSec <= 0.0f || volumeMl <= 0.0f) {
        return 0;
    }
    const double seconds = static_cast<double>(volumeMl) / static_cast<double>(cfg_.flowRateMlPerSec);
    return static_cast<uint32_t>(std::llround(seconds * 1000.0));
}

bool DosingController::setFlowRate(float mlPerSec) {
    if (phase_ != DosingPhase::IDLE || mlPerSec <= 0.05f || mlPerSec > 20.0f) {
        return false;
    }
    cfg_.flowRateMlPerSec = mlPerSec;
    return true;
}

bool DosingController::startDose(float volumeMl, uint32_t nowMs) {
    if (safetyTripped_ || phase_ != DosingPhase::IDLE) {
        return false;
    }
    if (std::isnan(volumeMl) || volumeMl < cfg_.minVolumeMl || volumeMl > cfg_.maxVolumeMl) {
        return false;
    }

    const uint32_t durationMs = computeDurationMs(volumeMl);
    // Reject any dose whose calculated runtime would breach the hard safety cutoff
    if (durationMs == 0 || durationMs >= cfg_.maxOnTimeoutMs) {
        return false;
    }

    phase_ = DosingPhase::DOSING;
    calibrationRun_ = false;
    activeVolumeMl_ = volumeMl;
    targetPumpDurationMs_ = durationMs;
    phaseStartMs_ = nowMs;
    pumpEnergized_ = true;
    watchdogTracking_ = true;
    watchdogOnStartMs_ = nowMs;
    return true;
}

bool DosingController::startCalibrationRun(uint32_t durationMs, uint32_t nowMs) {
    if (safetyTripped_ || phase_ != DosingPhase::IDLE) {
        return false;
    }
    if (durationMs == 0 || durationMs >= cfg_.maxOnTimeoutMs) {
        return false;
    }

    phase_ = DosingPhase::DOSING;
    calibrationRun_ = true;
    activeVolumeMl_ = 0.0f;
    targetPumpDurationMs_ = durationMs;
    phaseStartMs_ = nowMs;
    pumpEnergized_ = true;
    watchdogTracking_ = true;
    watchdogOnStartMs_ = nowMs;
    return true;
}

void DosingController::tripSafetyCutoff() {
    pumpEnergized_ = false;
    safetyTripped_ = true;
    phase_ = DosingPhase::SAFETY_LOCKOUT;
    watchdogTracking_ = false;
    calibrationRun_ = false;
    activeVolumeMl_ = 0.0f;
}

void DosingController::emergencyStop() {
    tripSafetyCutoff();
}

void DosingController::resetSafetyLockout() {
    if (phase_ == DosingPhase::SAFETY_LOCKOUT) {
        pumpEnergized_ = false;
        safetyTripped_ = false;
        watchdogTracking_ = false;
        phase_ = DosingPhase::IDLE;
    }
}

void DosingController::enforceHardSafetyCutoff(uint32_t nowMs, bool physicalPumpActive) {
    if (physicalPumpActive) {
        if (!watchdogTracking_) {
            // Catch anomalous pump activation outside normal startDose()
            watchdogTracking_ = true;
            watchdogOnStartMs_ = nowMs;
        }
        const uint32_t continuousOnMs = static_cast<uint32_t>(nowMs - watchdogOnStartMs_);
        if (continuousOnMs >= cfg_.maxOnTimeoutMs) {
            tripSafetyCutoff();
        }
    } else {
        watchdogTracking_ = false;
    }
}

void DosingController::update(uint32_t nowMs) {
    // Always evaluate independent hard safety cutoff first
    enforceHardSafetyCutoff(nowMs, pumpEnergized_);
    if (safetyTripped_) {
        pumpEnergized_ = false;
        return;
    }

    const uint32_t elapsed = static_cast<uint32_t>(nowMs - phaseStartMs_);

    switch (phase_) {
        case DosingPhase::IDLE:
        case DosingPhase::SAFETY_LOCKOUT:
            pumpEnergized_ = false;
            break;

        case DosingPhase::DOSING:
            if (elapsed >= targetPumpDurationMs_) {
                pumpEnergized_ = false;
                watchdogTracking_ = false;
                if (!calibrationRun_) {
                    totalDosedMl_ += activeVolumeMl_;
                    lastDoseMl_ = activeVolumeMl_;
                    pendingLogDoseMl_ += activeVolumeMl_;
                    ++doseCount_;
                    phase_ = (cfg_.airPurgeMs > 0) ? DosingPhase::AIR_PURGE : DosingPhase::COOLDOWN;
                } else {
                    // Calibration runs skip chamber air-purge so gravimetric sample is undisturbed
                    phase_ = DosingPhase::COOLDOWN;
                }
                phaseStartMs_ = nowMs;
            }
            break;

        case DosingPhase::AIR_PURGE:
            pumpEnergized_ = false;
            if (elapsed >= cfg_.airPurgeMs) {
                phase_ = (cfg_.cooldownMs > 0) ? DosingPhase::COOLDOWN : DosingPhase::IDLE;
                phaseStartMs_ = nowMs;
            }
            break;

        case DosingPhase::COOLDOWN:
            pumpEnergized_ = false;
            if (elapsed >= cfg_.cooldownMs) {
                phase_ = DosingPhase::IDLE;
                calibrationRun_ = false;
            }
            break;
    }
}

float DosingController::consumePendingLogDoseMl() {
    const float value = pendingLogDoseMl_;
    pendingLogDoseMl_ = 0.0f;
    return value;
}

}  // namespace chamber
