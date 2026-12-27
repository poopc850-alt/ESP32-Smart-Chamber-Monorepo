#include "simulation_model.h"

namespace chamber {

namespace {
constexpr float AMBIENT_ROOM_TEMP_C = 29.0f;
constexpr float AMBIENT_ROOM_RH_PCT = 64.0f;
constexpr float TARGET_CHAMBER_RH   = 91.5f;
}  // namespace

SimulationModel::SimulationModel(float startAirTempC, float startBedTempC, float startRhPct)
    : airTempC_(startAirTempC), bedTempC_(startBedTempC), rhPct_(startRhPct) {}

float SimulationModel::pseudoNoise(float amplitude) {
    // Deterministic Xorshift32 PRNG for reproducible simulation behavior
    uint32_t x = rngState_;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    rngState_ = x;
    const float unit = (static_cast<float>(x & 0xFFFFU) / 32767.5f) - 1.0f;
    return unit * amplitude;
}

SensorReading SimulationModel::step(float dtSec, bool coolerOn, bool purgeOn, bool pumpOn, uint32_t nowMs) {
    if (dtSec <= 0.0f) {
        dtSec = 1.0f;
    }

    // Air thermal dynamics: insulated EPS/PU chamber leakage + screened purge air exchange
    // vs 2x TEC1-12706 (144W input) cooling bank
    const float passiveLeakRate = (AMBIENT_ROOM_TEMP_C - airTempC_) * 0.0008f;
    const float purgeIngressRate = purgeOn ? (AMBIENT_ROOM_TEMP_C - airTempC_) * 0.0014f : 0.0f;
    const float peltierCoolingRate = coolerOn ? -0.042f : 0.0f;

    airTempC_ += (passiveLeakRate + purgeIngressRate + peltierCoolingRate) * dtSec;
    airTempC_ += pseudoNoise(0.020f);

    // Grain-bed core temperature follows chamber air with thermal mass lag
    // plus +0.28 C exothermic respiration heat during active germination
    const float bedEquilibriumC = airTempC_ + 0.28f;
    bedTempC_ += ((bedEquilibriumC - bedTempC_) * 0.008f) * dtSec;
    bedTempC_ += pseudoNoise(0.015f);

    // Relative humidity dynamics: moist grain bed restores toward ~91.5% RH,
    // CO2 purge flushes humid air slightly, Peltier condensation pulls a small amount,
    // and GA3 mist dosing elevates humidity transiently.
    float rhRate = (TARGET_CHAMBER_RH - rhPct_) * 0.0035f;
    if (purgeOn) {
        rhRate += (AMBIENT_ROOM_RH_PCT - rhPct_) * 0.0045f;
    }
    if (coolerOn) {
        rhRate -= 0.006f;
    }
    if (pumpOn) {
        rhRate += 0.12f;
    }
    rhPct_ += rhRate * dtSec + pseudoNoise(0.08f);
    if (rhPct_ < 45.0f) rhPct_ = 45.0f;
    if (rhPct_ > 99.0f) rhPct_ = 99.0f;

    SensorReading reading;
    reading.airTempC = airTempC_;
    reading.bedTempC = bedTempC_;
    reading.rhPct = rhPct_;
    reading.airValid = true;
    reading.bedValid = true;
    reading.timestampMs = nowMs;
    return reading;
}

}  // namespace chamber
