#pragma once

#include <stdint.h>
#include "chamber_types.h"

namespace chamber {

struct ThermalConfig {
    float    maltingSetpointC     = 18.0f;
    float    ambientSetpointC     = 25.0f;
    float    hysteresisBandC      = 0.5f;
    float    bedOverheatDeltaC    = 2.0f;
    float    minValidTempC        = -10.0f;
    float    maxValidTempC        = 65.0f;
    uint32_t minSwitchIntervalMs  = 5000UL;
    uint32_t heatsinkOverrunMs    = 60000UL;
};

class ThermalController {
public:
    explicit ThermalController(const ThermalConfig& cfg = ThermalConfig{});

    void setPreset(ThermalPreset preset);
    void togglePreset();
    ThermalPreset preset() const { return preset_; }

    float setpointC() const;
    float hysteresisBandC() const { return cfg_.hysteresisBandC; }
    float upperThresholdC() const { return setpointC() + cfg_.hysteresisBandC; }
    float lowerThresholdC() const { return setpointC() - cfg_.hysteresisBandC; }

    // Non-blocking periodic evaluation (call every 1 s with fresh SensorReading)
    void update(const SensorReading& reading, uint32_t nowMs);

    bool isCoolerOn() const { return coolerOn_; }
    bool isHeatsinkFanOn() const { return heatsinkFanOn_; }
    bool isSensorFault() const { return sensorFault_; }
    float lastControlTempC() const { return lastControlTempC_; }

private:
    bool isPlausible(float tempC) const;
    void setCoolerState(bool on, uint32_t nowMs);

    ThermalConfig cfg_;
    ThermalPreset preset_           = ThermalPreset::MALTING_18C;
    bool          coolerOn_         = false;
    bool          heatsinkFanOn_    = false;
    bool          sensorFault_      = false;
    bool          hasSwitchedOnce_  = false;
    uint32_t      lastSwitchMs_     = 0;
    uint32_t      coolerTurnedOffMs_ = 0;
    float         lastControlTempC_ = 0.0f;
};

}  // namespace chamber
