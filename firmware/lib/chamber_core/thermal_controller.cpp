#include "thermal_controller.h"

#include <cmath>

namespace chamber {

ThermalController::ThermalController(const ThermalConfig& cfg) : cfg_(cfg) {}

void ThermalController::setPreset(ThermalPreset preset) {
    preset_ = preset;
}

void ThermalController::togglePreset() {
    preset_ = (preset_ == ThermalPreset::MALTING_18C)
                  ? ThermalPreset::AMBIENT_25C
                  : ThermalPreset::MALTING_18C;
}

float ThermalController::setpointC() const {
    return (preset_ == ThermalPreset::MALTING_18C)
               ? cfg_.maltingSetpointC
               : cfg_.ambientSetpointC;
}

bool ThermalController::isPlausible(float tempC) const {
    return !std::isnan(tempC) && !std::isinf(tempC) &&
           tempC >= cfg_.minValidTempC && tempC <= cfg_.maxValidTempC;
}

void ThermalController::setCoolerState(bool on, uint32_t nowMs) {
    if (coolerOn_ == on) {
        return;
    }
    coolerOn_ = on;
    hasSwitchedOnce_ = true;
    lastSwitchMs_ = nowMs;

    if (on) {
        heatsinkFanOn_ = true;
    } else {
        coolerTurnedOffMs_ = nowMs;
    }
}

void ThermalController::update(const SensorReading& reading, uint32_t nowMs) {
    const bool airOk = reading.airValid && isPlausible(reading.airTempC);
    const bool bedOk = reading.bedValid && isPlausible(reading.bedTempC);

    // Fail-safe: if both sensors fail or read out-of-range, disable Peltier bank immediately.
    if (!airOk && !bedOk) {
        sensorFault_ = true;
        setCoolerState(false, nowMs);
        if (heatsinkFanOn_ && hasSwitchedOnce_ &&
            static_cast<uint32_t>(nowMs - coolerTurnedOffMs_) >= cfg_.heatsinkOverrunMs) {
            heatsinkFanOn_ = false;
        }
        return;
    }

    sensorFault_ = false;
    // Primary closed-loop source is SHT31 chamber air temperature; fall back to
    // DS18B20 grain-bed probe if SHT31 drops out temporarily.
    const float controlTemp = airOk ? reading.airTempC : reading.bedTempC;
    lastControlTempC_ = controlTemp;

    const bool bedOverheat = bedOk && (reading.bedTempC >= (setpointC() + cfg_.bedOverheatDeltaC));
    const bool dwellElapsed = !hasSwitchedOnce_ ||
                              (static_cast<uint32_t>(nowMs - lastSwitchMs_) >= cfg_.minSwitchIntervalMs);

    if (!coolerOn_) {
        if ((controlTemp >= upperThresholdC() || bedOverheat) && dwellElapsed) {
            setCoolerState(true, nowMs);
        }
    } else {
        // Turn off only when air is at/below lower band AND grain bed is not overheating
        if (controlTemp <= lowerThresholdC() && !bedOverheat && dwellElapsed) {
            setCoolerState(false, nowMs);
        }
    }

    // Heatsink fan runs whenever Peltiers are energized plus post-cool overrun
    // so residual hot-side heat is safely dissipated.
    if (coolerOn_) {
        heatsinkFanOn_ = true;
    } else if (heatsinkFanOn_ && hasSwitchedOnce_) {
        if (static_cast<uint32_t>(nowMs - coolerTurnedOffMs_) >= cfg_.heatsinkOverrunMs) {
            heatsinkFanOn_ = false;
        }
    }
}

}  // namespace chamber
