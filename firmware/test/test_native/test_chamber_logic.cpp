#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <string>

#include "chamber_types.h"
#include "config.h"
#include "dosing_controller.h"
#include "purge_scheduler.h"
#include "simulation_model.h"
#include "telemetry_formatter.h"
#include "thermal_controller.h"

namespace {

int gTestsRun = 0;

#define CHECK(expr)                                                                         \
    do {                                                                                    \
        ++gTestsRun;                                                                        \
        if (!(expr)) {                                                                      \
            std::cerr << "[FAIL] " << __FILE__ << ":" << __LINE__ << " -> " #expr << "\n";  \
            return 1;                                                                       \
        }                                                                                   \
    } while (0)

#define CHECK_NEAR(actual, expected, eps) CHECK(std::fabs((actual) - (expected)) <= (eps))

int testGpioSafetyRules() {
    const uint8_t actuators[] = {
        PIN_COOLER_CTRL,
        PIN_PUMP_CTRL,
        PIN_PURGE_FAN_CTRL,
        PIN_HEATSINK_FAN_CTRL,
        PIN_STATUS_LED
    };

    for (uint8_t pin : actuators) {
        CHECK(!pin_safety::isInputOnlyPin(pin));
        CHECK(!pin_safety::isRiskyBootStrappingPin(pin));
        CHECK(!pin_safety::isInternalFlashPin(pin));
        CHECK(!pin_safety::isUart0Pin(pin));
        CHECK(pin_safety::isSafeActuatorPin(pin));
    }
    CHECK(pin_safety::areAllPinsUnique());
    return 0;
}

int testThermalHysteresisAndPresets() {
    chamber::ThermalConfig cfg;
    cfg.maltingSetpointC = 18.0f;
    cfg.ambientSetpointC = 25.0f;
    cfg.hysteresisBandC = 0.5f;
    cfg.minSwitchIntervalMs = 5000UL;
    cfg.heatsinkOverrunMs = 60000UL;

    chamber::ThermalController ctrl(cfg);
    CHECK_NEAR(ctrl.setpointC(), 18.0f, 1e-4f);
    CHECK_NEAR(ctrl.upperThresholdC(), 18.5f, 1e-4f);
    CHECK_NEAR(ctrl.lowerThresholdC(), 17.5f, 1e-4f);
    CHECK(!ctrl.isCoolerOn());

    chamber::SensorReading r;
    r.airValid = true;
    r.bedValid = true;
    r.rhPct = 91.0f;

    // Below upper threshold (18.45 C): cooler remains OFF
    r.airTempC = 18.45f;
    r.bedTempC = 18.60f;
    ctrl.update(r, 1000);
    CHECK(!ctrl.isCoolerOn());

    // Crosses upper threshold (18.50 C): cooler turns ON, heatsink fan ON
    r.airTempC = 18.50f;
    ctrl.update(r, 2000);
    CHECK(ctrl.isCoolerOn());
    CHECK(ctrl.isHeatsinkFanOn());

    // Inside hysteresis band (17.80 C): cooler stays ON
    r.airTempC = 17.80f;
    ctrl.update(r, 10000);
    CHECK(ctrl.isCoolerOn());

    // Anti-chatter dwell check: drop below 17.50 C before 5000 ms elapsed from switch
    chamber::ThermalController dwellCtrl(cfg);
    r.airTempC = 19.0f;
    dwellCtrl.update(r, 1000);
    CHECK(dwellCtrl.isCoolerOn());
    r.airTempC = 17.0f;
    dwellCtrl.update(r, 3000);  // only 2000 ms elapsed
    CHECK(dwellCtrl.isCoolerOn());
    dwellCtrl.update(r, 6000);  // 5000 ms elapsed -> now turns OFF
    CHECK(!dwellCtrl.isCoolerOn());

    // Normal turn-off at 17.50 C + heatsink fan 60 s post-cool overrun
    r.airTempC = 17.50f;
    ctrl.update(r, 20000);
    CHECK(!ctrl.isCoolerOn());
    CHECK(ctrl.isHeatsinkFanOn());

    ctrl.update(r, 79000);  // 59 s after OFF -> heatsink fan still ON
    CHECK(ctrl.isHeatsinkFanOn());

    ctrl.update(r, 80000);  // 60 s after OFF -> heatsink fan turns OFF
    CHECK(!ctrl.isHeatsinkFanOn());

    // Toggle to 25.0 +/- 0.5 C ambient-comparison preset
    ctrl.togglePreset();
    CHECK(ctrl.preset() == chamber::ThermalPreset::AMBIENT_25C);
    CHECK_NEAR(ctrl.setpointC(), 25.0f, 1e-4f);

    r.airTempC = 25.40f;
    r.bedTempC = 25.40f;
    ctrl.update(r, 90000);
    CHECK(!ctrl.isCoolerOn());

    r.airTempC = 25.55f;
    ctrl.update(r, 96000);
    CHECK(ctrl.isCoolerOn());

    r.airTempC = 24.45f;
    ctrl.update(r, 102000);
    CHECK(!ctrl.isCoolerOn());

    // Dual-sensor failure -> fail-safe cooler OFF
    r.airTempC = 30.0f;
    ctrl.update(r, 108000);
    CHECK(ctrl.isCoolerOn());

    r.airValid = false;
    r.bedValid = false;
    ctrl.update(r, 109000);
    CHECK(!ctrl.isCoolerOn());
    CHECK(ctrl.isSensorFault());

    return 0;
}

int testCo2PurgeSchedulerAndRollover() {
    chamber::PurgeConfig cfg;
    cfg.intervalMs = CO2_PURGE_INTERVAL_MS;  // 3 hours = 10,800,000 ms
    cfg.durationMs = CO2_PURGE_DURATION_MS;  // 120 seconds = 120,000 ms

    chamber::PurgeScheduler sched(cfg);
    sched.begin(0);
    CHECK(!sched.isActive());
    CHECK(sched.msUntilNextPurge(0) == 10800000UL);

    sched.update(10799999UL);
    CHECK(!sched.isActive());

    // Trigger at exactly 3 hours
    sched.update(10800000UL);
    CHECK(sched.isActive());
    CHECK(sched.purgeCount() == 1);
    CHECK(sched.remainingPurgeMs(10800000UL) == 120000UL);

    // Still active at 119.999 s
    sched.update(10919999UL);
    CHECK(sched.isActive());

    // Stops at exactly 120 s
    sched.update(10920000UL);
    CHECK(!sched.isActive());

    // Manual trigger
    CHECK(sched.triggerManual(11000000UL));
    CHECK(sched.isActive());
    CHECK(sched.purgeCount() == 2);
    CHECK(!sched.triggerManual(11010000UL));  // already active
    sched.update(11120000UL);
    CHECK(!sched.isActive());

    // Test uint32_t millis() wrap-around (49.7 day overflow)
    const uint32_t nearWrap = 0xFFFFFF00UL;
    chamber::PurgeScheduler wrapSched(chamber::PurgeConfig{1000UL, 200UL});
    wrapSched.begin(nearWrap);
    wrapSched.update(static_cast<uint32_t>(nearWrap + 999UL));
    CHECK(!wrapSched.isActive());
    wrapSched.update(static_cast<uint32_t>(nearWrap + 1000UL));
    CHECK(wrapSched.isActive());
    wrapSched.update(static_cast<uint32_t>(nearWrap + 1200UL));
    CHECK(!wrapSched.isActive());

    return 0;
}

int testDosingControllerAndHardSafetyCutoff() {
    chamber::DosingConfig cfg;
    cfg.flowRateMlPerSec = 1.25f;
    cfg.defaultVolumeMl = 10.0f;
    cfg.airPurgeMs = 3000UL;
    cfg.cooldownMs = 5000UL;
    cfg.maxOnTimeoutMs = 15000UL;

    chamber::DosingController dosing(cfg);
    CHECK(dosing.computeDurationMs(10.0f) == 8000UL);

    // Start exact 10.0 mL dose at t = 1000 ms
    CHECK(dosing.startDefaultDose(1000));
    CHECK(dosing.phase() == chamber::DosingPhase::DOSING);
    CHECK(dosing.isPumpOn());
    CHECK(!dosing.isAirPurgeFanRequested());

    // Reject concurrent dose
    CHECK(!dosing.startDefaultDose(2000));

    // Pump still ON at 7999 ms elapsed
    dosing.update(8999);
    CHECK(dosing.isPumpOn());

    // At 8000 ms elapsed -> pump OFF, transitions to AIR_PURGE, records 10.0 mL
    dosing.update(9000);
    CHECK(!dosing.isPumpOn());
    CHECK(dosing.phase() == chamber::DosingPhase::AIR_PURGE);
    CHECK(dosing.isAirPurgeFanRequested());
    CHECK_NEAR(dosing.totalDosedMl(), 10.0f, 1e-4f);
    CHECK(dosing.doseCount() == 1);
    CHECK_NEAR(dosing.consumePendingLogDoseMl(), 10.0f, 1e-4f);
    CHECK_NEAR(dosing.consumePendingLogDoseMl(), 0.0f, 1e-4f);

    // After 3000 ms air purge -> COOLDOWN (fan OFF)
    dosing.update(12000);
    CHECK(dosing.phase() == chamber::DosingPhase::COOLDOWN);
    CHECK(!dosing.isAirPurgeFanRequested());
    CHECK(!dosing.isPumpOn());

    // After 5000 ms cooldown -> IDLE
    dosing.update(17000);
    CHECK(dosing.phase() == chamber::DosingPhase::IDLE);

    // Reject dose whose duration would breach maxOnTimeoutMs (e.g., 20 mL @ 1.25 mL/s = 16 s >= 15 s)
    CHECK(!dosing.startDose(20.0f, 18000));
    CHECK(dosing.phase() == chamber::DosingPhase::IDLE);

    // 10.0 s gravimetric calibration run does NOT add to GA3 totalDosedMl
    CHECK(dosing.startCalibrationRun(10000UL, 20000));
    CHECK(dosing.isPumpOn());
    CHECK(dosing.isCalibrationRun());
    dosing.update(30000);
    CHECK(!dosing.isPumpOn());
    CHECK(dosing.phase() == chamber::DosingPhase::COOLDOWN);
    CHECK_NEAR(dosing.totalDosedMl(), 10.0f, 1e-4f);  // unchanged
    dosing.update(35000);
    CHECK(dosing.phase() == chamber::DosingPhase::IDLE);

    // Independent HARD SAFETY CUTOFF test (simulated stuck-ON relay/pin fault)
    dosing.enforceHardSafetyCutoff(40000, true);
    CHECK(!dosing.isSafetyTripped());
    dosing.enforceHardSafetyCutoff(54999, true);
    CHECK(!dosing.isSafetyTripped());
    dosing.enforceHardSafetyCutoff(55000, true);  // 15,000 ms continuous ON -> TRIP!
    CHECK(dosing.isSafetyTripped());
    CHECK(dosing.phase() == chamber::DosingPhase::SAFETY_LOCKOUT);
    CHECK(!dosing.isPumpOn());
    CHECK(!dosing.startDefaultDose(60000));  // Locked out until operator resets

    dosing.resetSafetyLockout();
    CHECK(!dosing.isSafetyTripped());
    CHECK(dosing.phase() == chamber::DosingPhase::IDLE);

    return 0;
}

int testCsvAndJsonFormatting() {
    CHECK(std::strcmp(
              chamber::TELEMETRY_CSV_HEADER,
              "timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml") == 0);

    chamber::TelemetryRow row;
    row.timestampS = 1800;
    row.airTempC = 18.12f;
    row.bedTempC = 18.41f;
    row.rhPct = 91.4f;
    row.coolerOn = true;
    row.purgeOn = false;
    row.doseEventMl = 10.0f;

    char csv[128];
    chamber::formatCsvRow(row, csv, sizeof(csv));
    CHECK(std::string(csv) == "1800,18.12,18.41,91.4,1,0,10.00");

    // Ring buffer FIFO overwrite check
    chamber::TelemetryRingBuffer<3> ring;
    for (uint32_t i = 1; i <= 5; ++i) {
        chamber::TelemetryRow item;
        item.timestampS = i * 300;
        ring.push(item);
    }
    CHECK(ring.size() == 3);
    CHECK(ring.at(0).timestampS == 900);
    CHECK(ring.at(2).timestampS == 1500);

    // JSON status check
    chamber::ChamberStatus status;
    status.uptimeS = 3600;
    status.simulationMode = true;
    status.airTempC = 18.05f;
    status.bedTempC = 18.33f;
    status.rhPct = 91.2f;
    status.airSensorOk = true;
    status.bedSensorOk = true;
    char json[768];
    const int n = chamber::formatStatusJson(status, json, sizeof(json));
    CHECK(n > 100 && n < static_cast<int>(sizeof(json)));
    std::string js(json);
    CHECK(js.front() == '{' && js.back() == '}');
    CHECK(js.find("\"air_temp_c\":18.05") != std::string::npos);
    CHECK(js.find("\"preset\":\"malting_18c\"") != std::string::npos);

    return 0;
}

int testSixHourClosedLoopSimulation() {
    chamber::SimulationModel sim(24.0f, 24.2f, 88.0f);
    chamber::ThermalController thermal;
    chamber::PurgeScheduler purge;
    chamber::DosingController dosing;
    purge.begin(0);

    float minSettledAir = 99.0f;
    float maxSettledAir = -99.0f;
    bool dosedOnce = false;

    // Simulate 6 hours (21,600 s) at 1 Hz step
    for (uint32_t sec = 1; sec <= 21600UL; ++sec) {
        const uint32_t nowMs = sec * 1000UL;
        if (sec == 3600UL) {
            CHECK(dosing.startDefaultDose(nowMs));
            dosedOnce = true;
        }
        purge.update(nowMs);
        dosing.update(nowMs);
        const bool purgeFan = purge.isActive() || dosing.isAirPurgeFanRequested();
        const chamber::SensorReading r = sim.step(1.0f, thermal.isCoolerOn(), purgeFan, dosing.isPumpOn(), nowMs);
        thermal.update(r, nowMs);

        // After initial 30-min cooldown, check thermal regulation stability
        if (sec >= 1800UL) {
            if (r.airTempC < minSettledAir) minSettledAir = r.airTempC;
            if (r.airTempC > maxSettledAir) maxSettledAir = r.airTempC;
        }
    }

    CHECK(dosedOnce);
    CHECK_NEAR(dosing.totalDosedMl(), 10.0f, 1e-4f);
    CHECK(purge.purgeCount() == 2);  // Purged at 3h and 6h
    CHECK(minSettledAir >= 17.2f && maxSettledAir <= 18.8f);
    CHECK(!dosing.isSafetyTripped());
    return 0;
}

}  // namespace

int main() {
    if (testGpioSafetyRules() != 0) return 1;
    if (testThermalHysteresisAndPresets() != 0) return 1;
    if (testCo2PurgeSchedulerAndRollover() != 0) return 1;
    if (testDosingControllerAndHardSafetyCutoff() != 0) return 1;
    if (testCsvAndJsonFormatting() != 0) return 1;
    if (testSixHourClosedLoopSimulation() != 0) return 1;

    std::cout << "[PASS] All " << gTestsRun << " native firmware assertions passed cleanly!\n";
    return 0;
}
