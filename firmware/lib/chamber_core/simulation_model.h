#pragma once

#include <stdint.h>
#include "chamber_types.h"

namespace chamber {

// Physics-informed chamber simulator for SIMULATION_MODE=1.
// Models 2x TEC1-12706 cooling, tropical room ambient ingress (~29 C),
// germinating grain-bed metabolic warmth + thermal lag, CO2 purge RH drop,
// and GA3 misting RH bump without requiring physical sensors.
class SimulationModel {
public:
    explicit SimulationModel(float startAirTempC = 21.5f,
                             float startBedTempC = 21.8f,
                             float startRhPct    = 89.5f);

    SensorReading step(float dtSec, bool coolerOn, bool purgeOn, bool pumpOn, uint32_t nowMs);

private:
    float    airTempC_;
    float    bedTempC_;
    float    rhPct_;
    uint32_t rngState_ = 0x5A17C321UL;

    float pseudoNoise(float amplitude);
};

}  // namespace chamber
