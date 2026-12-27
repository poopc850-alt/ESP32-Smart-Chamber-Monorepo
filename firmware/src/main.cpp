// =============================================================================
// ESP32 Smart Malting & Precision GA3 Dosing Chamber — Main Firmware
// Target: DOIT ESP-WROOM-32 (30-pin) | Framework: Arduino (PlatformIO)
//
// Architectural Guarantees:
//   1. 100% Non-Blocking millis() control loop — ZERO delay() calls!
//   2. All GPIO pins centralized in include/config.h with compile-time
//      static_assert safety verification (no input-only or strapping actuators).
//   3. Independent pump hard safety cutoff watchdog (PUMP_MAX_ON_TIMEOUT_MS).
// =============================================================================

#include <Arduino.h>
#include <Wire.h>
#include <cstdio>
#include <cstring>

#include "button_input.h"
#include "chamber_types.h"
#include "config.h"
#include "display_ui.h"
#include "dosing_controller.h"
#include "purge_scheduler.h"
#include "sd_logger.h"
#include "sensors.h"
#include "telemetry_formatter.h"
#include "thermal_controller.h"
#include "web_api.h"

namespace {

// --- Actuator Hardware Output Helper (supports Active-LOW relays & Active-HIGH IRLZ44N MOSFETs) ---
inline void writeActuatorPin(uint8_t pin, bool active) {
#if ACTUATOR_ACTIVE_LOW
    digitalWrite(pin, active ? LOW : HIGH);
#else
    digitalWrite(pin, active ? HIGH : LOW);
#endif
}

inline bool readActuatorPinActive(uint8_t pin) {
#if ACTUATOR_ACTIVE_LOW
    return (digitalRead(pin) == LOW);
#else
    return (digitalRead(pin) == HIGH);
#endif
}

// --- Core Controllers (Pure C++17 portable logic from lib/chamber_core) ---
chamber::ThermalController thermalCtrl(chamber::ThermalConfig{
    SETPOINT_MALTING_C,
    SETPOINT_AMBIENT_C,
    HYSTERESIS_BAND_C,
    BED_OVERHEAT_OVERRIDE_C,
    SENSOR_MIN_VALID_TEMP_C,
    SENSOR_MAX_VALID_TEMP_C,
    COOLER_MIN_SWITCH_MS,
    HEATSINK_FAN_OVERRUN_MS
});

chamber::PurgeScheduler purgeSched(chamber::PurgeConfig{
    CO2_PURGE_INTERVAL_MS,
    CO2_PURGE_DURATION_MS
});

chamber::DosingController dosingCtrl(chamber::DosingConfig{
    PUMP_FLOW_RATE_ML_PER_SEC,
    DEFAULT_DOSE_VOLUME_ML,
    MIN_DOSE_VOLUME_ML,
    MAX_DOSE_VOLUME_ML,
    DOSE_AIR_PURGE_MS,
    DOSE_COOLDOWN_MS,
    PUMP_MAX_ON_TIMEOUT_MS
});

// --- Hardware Peripherals ---
ChamberSensors    sensors;
DisplayUI         displayUi;
SdTelemetryLogger sdLogger;

DebouncedButton   btnPreset(PIN_BTN_PRESET_TOGGLE, BUTTON_DEBOUNCE_MS);
DebouncedButton   btnDose(PIN_BTN_DOSE_TRIGGER, BUTTON_DEBOUNCE_MS);
DebouncedButton   btnPurge(PIN_BTN_PURGE_MANUAL, BUTTON_DEBOUNCE_MS);

// --- Scheduling Timestamps ---
uint32_t lastLogMs             = 0;
uint32_t lastSerialTelemetryMs = 0;
uint32_t lastHeartbeatBlinkMs  = 0;
bool     statusLedState        = false;

// --- Non-Blocking Serial Command Line Buffer ---
char   serialCmdBuf[64];
size_t serialCmdLen = 0;

chamber::ChamberStatus buildStatusSnapshot(uint32_t nowMs) {
    const chamber::SensorReading& r = sensors.latest();
    chamber::ChamberStatus s;
    s.uptimeS              = nowMs / 1000UL;
    s.simulationMode       = (SIMULATION_MODE != 0);
    s.preset               = thermalCtrl.preset();
    s.setpointC            = thermalCtrl.setpointC();
    s.hysteresisBandC      = thermalCtrl.hysteresisBandC();
    s.airTempC             = r.airTempC;
    s.bedTempC             = r.bedTempC;
    s.rhPct                = r.rhPct;
    s.airSensorOk          = r.airValid;
    s.bedSensorOk          = r.bedValid;
    s.coolerOn             = thermalCtrl.isCoolerOn();
    s.heatsinkFanOn        = thermalCtrl.isHeatsinkFanOn();
    s.purgeOn              = purgeSched.isActive() || dosingCtrl.isAirPurgeFanRequested();
    s.purgeRemainingS      = purgeSched.remainingPurgeMs(nowMs) / 1000UL;
    s.nextPurgeInS         = purgeSched.msUntilNextPurge(nowMs) / 1000UL;
    s.purgeCount           = purgeSched.purgeCount();
    s.dosingPhase          = dosingCtrl.phase();
    s.pumpOn               = dosingCtrl.isPumpOn();
    s.pumpSafetyTripped    = dosingCtrl.isSafetyTripped();
    s.pumpFlowRateMlPerSec = dosingCtrl.flowRateMlPerSec();
    s.totalDosedMl         = dosingCtrl.totalDosedMl();
    s.lastDoseMl           = dosingCtrl.lastDoseMl();
    s.doseCount            = dosingCtrl.doseCount();
    s.sdReady              = sdLogger.isSdReady();
    s.loggedRows           = sdLogger.loggedRowCount();
    return s;
}

ChamberApiCallbacks makeApiCallbacks() {
    ChamberApiCallbacks cb;
    cb.getStatus = []() -> chamber::ChamberStatus {
        return buildStatusSnapshot(millis());
    };
    cb.setPreset = [](chamber::ThermalPreset preset) {
        thermalCtrl.setPreset(preset);
    };
    cb.togglePreset = []() {
        thermalCtrl.togglePreset();
    };
    cb.triggerDose = [](float volumeMl) -> bool {
        return dosingCtrl.startDose(volumeMl, millis());
    };
    cb.triggerPurge = []() -> bool {
        return purgeSched.triggerManual(millis());
    };
    cb.triggerCalibrationRun = []() -> bool {
        return dosingCtrl.startCalibrationRun(PUMP_CALIBRATION_RUN_MS, millis());
    };
    cb.emergencyStop = []() {
        dosingCtrl.emergencyStop();
        writeActuatorPin(PIN_PUMP_CTRL, false);
    };
    cb.resetSafety = []() {
        dosingCtrl.resetSafetyLockout();
    };
    return cb;
}

ChamberWebApi webApi(HTTP_SERVER_PORT, sdLogger, makeApiCallbacks());

void applyActuatorOutputs(uint32_t nowMs) {
    // Enforce independent hard safety watchdog against actual GPIO output state
    dosingCtrl.enforceHardSafetyCutoff(nowMs, readActuatorPinActive(PIN_PUMP_CTRL));

    const bool coolerActive = thermalCtrl.isCoolerOn();
    const bool heatsinkActive = thermalCtrl.isHeatsinkFanOn();
    const bool pumpActive = dosingCtrl.isPumpOn();
    const bool purgeFanActive = purgeSched.isActive() || dosingCtrl.isAirPurgeFanRequested();

    writeActuatorPin(PIN_COOLER_CTRL, coolerActive);
    writeActuatorPin(PIN_HEATSINK_FAN_CTRL, heatsinkActive);
    writeActuatorPin(PIN_PUMP_CTRL, pumpActive);
    writeActuatorPin(PIN_PURGE_FAN_CTRL, purgeFanActive);
}

void logTelemetrySnapshot(uint32_t nowMs) {
    const chamber::SensorReading& r = sensors.latest();
    chamber::TelemetryRow row;
    row.timestampS  = nowMs / 1000UL;
    row.airTempC    = r.airTempC;
    row.bedTempC    = r.bedTempC;
    row.rhPct       = r.rhPct;
    row.coolerOn    = thermalCtrl.isCoolerOn();
    row.purgeOn     = purgeSched.isActive() || dosingCtrl.isAirPurgeFanRequested();
    row.doseEventMl = dosingCtrl.consumePendingLogDoseMl();

    sdLogger.logRow(row);
}

void processSerialCommand(const char* cmd, uint32_t nowMs) {
    if (std::strcmp(cmd, "help") == 0) {
        Serial.println(F("Commands: status | preset18 | preset25 | dose | cal10s | purge | estop | reset | csv"));
    } else if (std::strcmp(cmd, "status") == 0) {
        char jsonBuf[768];
        chamber::formatStatusJson(buildStatusSnapshot(nowMs), jsonBuf, sizeof(jsonBuf));
        Serial.println(jsonBuf);
    } else if (std::strcmp(cmd, "preset18") == 0) {
        thermalCtrl.setPreset(chamber::ThermalPreset::MALTING_18C);
        Serial.println(F("[CMD] Setpoint -> 18.0 C (Malting)"));
    } else if (std::strcmp(cmd, "preset25") == 0) {
        thermalCtrl.setPreset(chamber::ThermalPreset::AMBIENT_25C);
        Serial.println(F("[CMD] Setpoint -> 25.0 C (Ambient Control)"));
    } else if (std::strcmp(cmd, "dose") == 0) {
        const bool ok = dosingCtrl.startDefaultDose(nowMs);
        Serial.println(ok ? F("[CMD] 10.0 mL GA3 dose started") : F("[CMD] Dose rejected (busy/locked)"));
    } else if (std::strcmp(cmd, "cal10s") == 0) {
        const bool ok = dosingCtrl.startCalibrationRun(PUMP_CALIBRATION_RUN_MS, nowMs);
        Serial.println(ok ? F("[CMD] 10.0 s gravimetric calibration run started")
                          : F("[CMD] Calibration rejected (busy/locked)"));
    } else if (std::strcmp(cmd, "purge") == 0) {
        const bool ok = purgeSched.triggerManual(nowMs);
        Serial.println(ok ? F("[CMD] Manual 120 s CO2 purge started") : F("[CMD] Purge already active"));
    } else if (std::strcmp(cmd, "estop") == 0) {
        dosingCtrl.emergencyStop();
        writeActuatorPin(PIN_PUMP_CTRL, false);
        Serial.println(F("[CMD] EMERGENCY STOP — Pump locked OFF"));
    } else if (std::strcmp(cmd, "reset") == 0) {
        dosingCtrl.resetSafetyLockout();
        Serial.println(F("[CMD] Pump safety lockout cleared"));
    } else if (std::strcmp(cmd, "csv") == 0) {
        Serial.println(chamber::TELEMETRY_CSV_HEADER);
        const auto& ring = sdLogger.ringBuffer();
        char rowBuf[104];
        for (size_t i = 0; i < ring.size(); ++i) {
            chamber::formatCsvRow(ring.at(i), rowBuf, sizeof(rowBuf));
            Serial.println(rowBuf);
        }
    }
}

void pollSerialConsole(uint32_t nowMs) {
    while (Serial.available() > 0) {
        const char ch = static_cast<char>(Serial.read());
        if (ch == '\r' || ch == '\n') {
            if (serialCmdLen > 0) {
                serialCmdBuf[serialCmdLen] = '\0';
                processSerialCommand(serialCmdBuf, nowMs);
                serialCmdLen = 0;
            }
        } else if (serialCmdLen < sizeof(serialCmdBuf) - 1) {
            serialCmdBuf[serialCmdLen++] = ch;
        }
    }
}

}  // namespace

void setup() {
    // 1. SAFETY FIRST: De-energize all high-power actuator GPIOs immediately on boot
    pinMode(PIN_COOLER_CTRL, OUTPUT);
    pinMode(PIN_PUMP_CTRL, OUTPUT);
    pinMode(PIN_PURGE_FAN_CTRL, OUTPUT);
    pinMode(PIN_HEATSINK_FAN_CTRL, OUTPUT);
    pinMode(PIN_STATUS_LED, OUTPUT);

    writeActuatorPin(PIN_COOLER_CTRL, false);
    writeActuatorPin(PIN_PUMP_CTRL, false);
    writeActuatorPin(PIN_PURGE_FAN_CTRL, false);
    writeActuatorPin(PIN_HEATSINK_FAN_CTRL, false);
    digitalWrite(PIN_STATUS_LED, LOW);

    Serial.begin(115200);
    const uint32_t nowMs = millis();

    Serial.println(F("\n=== ESP32 Smart Malting & Precision GA3 Dosing Chamber ==="));
#if SIMULATION_MODE
    Serial.println(F("[MODE] SIMULATION_MODE=1 (Mock sensors active over Serial & Wi-Fi)"));
#else
    Serial.println(F("[MODE] HARDWARE MODE (SHT31 + DS18B20 + MicroSD)"));
#endif

    // 2. Initialize I2C bus, booth pushbuttons, sensors, display, MicroSD, scheduler, and Wi-Fi API
    Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);

    btnPreset.begin();
    btnDose.begin();
    btnPurge.begin();

    sensors.begin(nowMs);
    displayUi.begin(nowMs);
    sdLogger.begin();
    purgeSched.begin(nowMs);
    webApi.begin(nowMs);

    // Capture initial t=0 baseline row
    thermalCtrl.update(sensors.latest(), nowMs);
    applyActuatorOutputs(nowMs);
    logTelemetrySnapshot(nowMs);

    lastLogMs = nowMs;
    lastSerialTelemetryMs = nowMs;
    lastHeartbeatBlinkMs = nowMs;

    Serial.print(F("[WIFI] IP: "));
    Serial.println(webApi.ipAddress());
    Serial.println(F("[INFO] Type 'help' in Serial Monitor for bench commands."));
}

void loop() {
    const uint32_t nowMs = millis();

    // 1. Poll physical booth pushbuttons (debounced, non-blocking)
    if (btnPreset.wasPressed(nowMs)) {
        thermalCtrl.togglePreset();
    }
    if (btnDose.wasPressed(nowMs)) {
        dosingCtrl.startDefaultDose(nowMs);
    }
    if (btnPurge.wasPressed(nowMs)) {
        purgeSched.triggerManual(nowMs);
    }

    // 2. Poll Serial bench commands (non-blocking)
    pollSerialConsole(nowMs);

    // 3. Acquire SHT31 + async DS18B20 every 1 second & run closed-loop thermal hysteresis
    const bool freshSample = sensors.poll(
        nowMs,
        thermalCtrl.isCoolerOn(),
        purgeSched.isActive() || dosingCtrl.isAirPurgeFanRequested(),
        dosingCtrl.isPumpOn()
    );
    if (freshSample) {
        thermalCtrl.update(sensors.latest(), nowMs);
    }

    // 4. Advance CO2 air-rest purge scheduler & GA3 peristaltic dosing state machine
    purgeSched.update(nowMs);
    dosingCtrl.update(nowMs);

    // 5. Commit physical actuator outputs & enforce independent pump hard safety cutoff
    applyActuatorOutputs(nowMs);

    // 6. Write CSV telemetry row to MicroSD (and RAM ring buffer) every 5 minutes
    if (static_cast<uint32_t>(nowMs - lastLogMs) >= LOG_INTERVAL_MS) {
        lastLogMs = nowMs;
        logTelemetrySnapshot(nowMs);
    }

    // 7. Service local Wi-Fi AP/STA HTTP API
    webApi.update(nowMs);

    // 8. Refresh local 1.5" OLED / 16x2 LCD & Serial telemetry stream
    const chamber::ChamberStatus snapshot = buildStatusSnapshot(nowMs);
    displayUi.update(snapshot, webApi.ipAddress(), nowMs);

    if (static_cast<uint32_t>(nowMs - lastSerialTelemetryMs) >= SERIAL_TELEMETRY_MS) {
        lastSerialTelemetryMs = nowMs;
        char jsonBuf[768];
        chamber::formatStatusJson(snapshot, jsonBuf, sizeof(jsonBuf));
        Serial.println(jsonBuf);
    }

    // 9. Non-blocking status LED heartbeat (fast blink if pump safety tripped, 1 Hz normal)
    const uint32_t blinkPeriodMs = dosingCtrl.isSafetyTripped() ? 150UL : 1000UL;
    if (static_cast<uint32_t>(nowMs - lastHeartbeatBlinkMs) >= blinkPeriodMs) {
        lastHeartbeatBlinkMs = nowMs;
        statusLedState = !statusLedState;
        digitalWrite(PIN_STATUS_LED, statusLedState ? HIGH : LOW);
    }
}
