#pragma once

#include <stdint.h>
#include "chamber_types.h"
#include "simulation_model.h"

#if !SIMULATION_MODE
#include <Adafruit_SHT31.h>
#include <DallasTemperature.h>
#include <OneWire.h>
#endif

class ChamberSensors {
public:
    ChamberSensors();

    void begin(uint32_t nowMs);

    // Non-blocking periodic poll (acquires SHT31 + async DS18B20 every SENSOR_READ_INTERVAL_MS).
    // Returns true when a fresh reading was captured.
    bool poll(uint32_t nowMs, bool coolerOn, bool purgeOn, bool pumpOn);

    const chamber::SensorReading& latest() const { return latest_; }
    bool isSht31Ready() const { return sht31Ready_; }
    bool isDs18b20Ready() const { return ds18b20Ready_; }

private:
    chamber::SensorReading  latest_;
    chamber::SimulationModel simModel_;
    uint32_t                lastSampleMs_     = 0;
    bool                    conversionActive_ = false;
    bool                    sht31Ready_       = false;
    bool                    ds18b20Ready_     = false;

#if !SIMULATION_MODE
    Adafruit_SHT31          sht31_;
    OneWire                 oneWire_;
    DallasTemperature       ds18b20_;
#endif
};
