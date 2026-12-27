#pragma once

#include <stddef.h>
#include <stdint.h>

// =============================================================================
// ESP32 Smart Malting & Precision GA3 Dosing Chamber — Single-Source Config
// Board: DOIT ESP-WROOM-32 (30-pin DevKit V1)
// =============================================================================

// -----------------------------------------------------------------------------
// 1. Build-Time Mode & Display Selection Flags
// -----------------------------------------------------------------------------
// Set to 1 (or pass -DSIMULATION_MODE=1 in platformio.ini) to output realistic
// mock sensor telemetry over Serial and Wi-Fi when physical hardware is absent.
#ifndef SIMULATION_MODE
#define SIMULATION_MODE 0
#endif

// Display backend enum constants
#define DISPLAY_OLED_1_5  1
#define DISPLAY_LCD_16X2  2

// Switch between 1.5" I2C OLED (DISPLAY_OLED_1_5) and 16x2 I2C LCD (DISPLAY_LCD_16X2)
#ifndef DISPLAY_TYPE
#define DISPLAY_TYPE DISPLAY_OLED_1_5
#endif

// 1.5" OLED controller sub-variants (when DISPLAY_TYPE == DISPLAY_OLED_1_5):
//   1 = SH1107 128x128 I2C (common 1.5" monochrome OLED)
//   2 = SSD1327 128x128 I2C (common 1.5" grayscale OLED)
//   3 = SSD1306 128x64 I2C  (common 0.96"/1.3" fallback OLED)
#ifndef OLED_CONTROLLER_VARIANT
#define OLED_CONTROLLER_VARIANT 1
#endif

// -----------------------------------------------------------------------------
// 2. Verified GPIO Pin Assignments (DOIT ESP-WROOM-32 30-pin)
// -----------------------------------------------------------------------------
// STRICT GPIO SAFETY RULES:
//   - NEVER assign input-only pins (GPIO 34, 35, 36, 39) to actuators.
//   - NEVER assign boot-strapping pins (GPIO 0, 2, 12, 15) to relays, MOSFETs,
//     or the peristaltic pump.
//   - NEVER assign internal SPI flash pins (GPIO 6..11) or UART0 (GPIO 1, 3).
//
// ACTUATOR DRIVE SAFETY NOTE:
//   Drive the 2x TEC1-12706 (12V 6A each), 12V Peristaltic Pump, and 12V Fans
//   through either:
//     (a) 12V Optocoupler Relay Modules (rated >= 20A/30A or dual 10A for TEC), OR
//     (b) Logic-level N-channel MOSFETs such as IRLZ44N (Vgs(th) = 1.0..2.0V,
//         low Rds(on) at 3.3V gate drive, with 220R gate resistor + 10kR pulldown).
//   WARNING: NEVER drive an IRF520N directly from 3.3V ESP32 GPIO!
//   IRF520N requires Vgs = 10V for saturation; at 3.3V it operates in the high-
//   resistance linear region and will severely overheat or fail under 6A-12A loads.

// --- I2C Bus (SHT31 Air Temp/RH + 1.5" OLED or 16x2 LCD) ---
constexpr uint8_t PIN_I2C_SDA             = 21;
constexpr uint8_t PIN_I2C_SCL             = 22;

// --- OneWire Bus (Waterproof DS18B20 Grain-Bed Core Temp, 4.7k pull-up to 3.3V) ---
constexpr uint8_t PIN_DS18B20             = 4;

// --- SPI Bus (MicroSD Card Module, Hardware VSPI) ---
constexpr uint8_t PIN_SD_CS               = 5;
constexpr uint8_t PIN_SD_SCK              = 18;
constexpr uint8_t PIN_SD_MISO             = 19;
constexpr uint8_t PIN_SD_MOSI             = 23;

// --- High-Power Actuator Outputs (Safe, non-strapping, glitch-free GPIOs) ---
// TEC1-12706 (2x 12V 6A) Peltier Bank Control
constexpr uint8_t PIN_COOLER_CTRL         = 25;
// 12V Peristaltic GA3 Dosing Pump Control
constexpr uint8_t PIN_PUMP_CTRL           = 26;
// 12V Screened Intake & Exhaust CO2 Air-Rest Purge Fans
constexpr uint8_t PIN_PURGE_FAN_CTRL      = 27;
// 12V Peltier Hot-Side Heatsink Fans (runs with TEC + post-cool overrun;
// may also be hardwired to constant 12V for fail-safe thermal dissipation)
constexpr uint8_t PIN_HEATSINK_FAN_CTRL   = 33;

// --- Local Booth UI Pushbuttons (Active LOW with internal INPUT_PULLUP) ---
constexpr uint8_t PIN_BTN_PRESET_TOGGLE   = 32;  // Toggle 18.0 C / 25.0 C preset
constexpr uint8_t PIN_BTN_DOSE_TRIGGER    = 16;  // Manual 10.0 mL GA3 dose
constexpr uint8_t PIN_BTN_PURGE_MANUAL    = 17;  // Manual CO2 purge cycle

// --- Safe External Status LED (Avoids strapping pin GPIO 2) ---
constexpr uint8_t PIN_STATUS_LED          = 13;

// --- Actuator Signal Polarity ---
// Set to 1 if using active-LOW optocoupler relay modules (LOW = Relay Energized).
// Set to 0 if using IRLZ44N logic-level N-channel MOSFETs or active-HIGH relays.
#ifndef ACTUATOR_ACTIVE_LOW
#define ACTUATOR_ACTIVE_LOW 0
#endif

// --- I2C Device Addresses ---
constexpr uint8_t I2C_ADDR_SHT31          = 0x44;
constexpr uint8_t I2C_ADDR_OLED           = 0x3C;
constexpr uint8_t I2C_ADDR_LCD1602        = 0x27;

// -----------------------------------------------------------------------------
// 3. Compile-Time GPIO Safety Verification (Static Assertions)
// -----------------------------------------------------------------------------
namespace pin_safety {

constexpr bool isInputOnlyPin(uint8_t pin) {
    return (pin == 34 || pin == 35 || pin == 36 || pin == 39);
}

constexpr bool isRiskyBootStrappingPin(uint8_t pin) {
    return (pin == 0 || pin == 2 || pin == 12 || pin == 15);
}

constexpr bool isInternalFlashPin(uint8_t pin) {
    return (pin >= 6 && pin <= 11);
}

constexpr bool isUart0Pin(uint8_t pin) {
    return (pin == 1 || pin == 3);
}

constexpr bool isSafeActuatorPin(uint8_t pin) {
    return (pin <= 33) &&
           !isInputOnlyPin(pin) &&
           !isRiskyBootStrappingPin(pin) &&
           !isInternalFlashPin(pin) &&
           !isUart0Pin(pin) &&
           (pin != 5);  // Reserve GPIO 5 (strapping/VSPI CS) away from actuators
}

constexpr bool areAllPinsUnique() {
    const uint8_t pins[] = {
        PIN_I2C_SDA,
        PIN_I2C_SCL,
        PIN_DS18B20,
        PIN_SD_CS,
        PIN_SD_SCK,
        PIN_SD_MISO,
        PIN_SD_MOSI,
        PIN_COOLER_CTRL,
        PIN_PUMP_CTRL,
        PIN_PURGE_FAN_CTRL,
        PIN_HEATSINK_FAN_CTRL,
        PIN_BTN_PRESET_TOGGLE,
        PIN_BTN_DOSE_TRIGGER,
        PIN_BTN_PURGE_MANUAL,
        PIN_STATUS_LED
    };
    const size_t count = sizeof(pins) / sizeof(pins[0]);
    for (size_t i = 0; i < count; ++i) {
        for (size_t j = i + 1; j < count; ++j) {
            if (pins[i] == pins[j]) {
                return false;
            }
        }
    }
    return true;
}

}  // namespace pin_safety

static_assert(pin_safety::isSafeActuatorPin(PIN_COOLER_CTRL),
              "SAFETY VIOLATION: PIN_COOLER_CTRL uses a forbidden ESP32 GPIO!");
static_assert(pin_safety::isSafeActuatorPin(PIN_PUMP_CTRL),
              "SAFETY VIOLATION: PIN_PUMP_CTRL uses a forbidden ESP32 GPIO!");
static_assert(pin_safety::isSafeActuatorPin(PIN_PURGE_FAN_CTRL),
              "SAFETY VIOLATION: PIN_PURGE_FAN_CTRL uses a forbidden ESP32 GPIO!");
static_assert(pin_safety::isSafeActuatorPin(PIN_HEATSINK_FAN_CTRL),
              "SAFETY VIOLATION: PIN_HEATSINK_FAN_CTRL uses a forbidden ESP32 GPIO!");
static_assert(pin_safety::isSafeActuatorPin(PIN_STATUS_LED),
              "SAFETY VIOLATION: PIN_STATUS_LED uses a forbidden ESP32 GPIO!");
static_assert(pin_safety::areAllPinsUnique(),
              "CONFIG ERROR: Duplicate GPIO pin assignment detected in config.h!");

// -----------------------------------------------------------------------------
// 4. Closed-Loop Thermal Control Parameters
// -----------------------------------------------------------------------------
constexpr float    SETPOINT_MALTING_C        = 18.0f;   // Optimal germination/malting preset
constexpr float    SETPOINT_AMBIENT_C        = 25.0f;   // Ambient-comparison control preset
constexpr float    HYSTERESIS_BAND_C         = 0.5f;    // +/- 0.5 C band (ON >= SP+0.5, OFF <= SP-0.5)
constexpr float    BED_OVERHEAT_OVERRIDE_C   = 2.0f;    // Force cooler ON if grain bed exceeds SP + 2.0 C
constexpr float    SENSOR_MIN_VALID_TEMP_C   = -10.0f;  // Plausibility lower bound
constexpr float    SENSOR_MAX_VALID_TEMP_C   = 65.0f;   // Plausibility upper bound

constexpr uint32_t SENSOR_READ_INTERVAL_MS   = 1000UL;  // 1 Hz sensor acquisition
constexpr uint32_t COOLER_MIN_SWITCH_MS      = 5000UL;  // 5 s anti-chatter dwell guard
constexpr uint32_t HEATSINK_FAN_OVERRUN_MS   = 60000UL; // 60 s post-cool heatsink dissipation

// -----------------------------------------------------------------------------
// 5. CO2 Air-Rest Purge Parameters
// -----------------------------------------------------------------------------
constexpr uint32_t CO2_PURGE_INTERVAL_MS     = 10800000UL; // 3 hours (3 * 3600 * 1000 ms)
constexpr uint32_t CO2_PURGE_DURATION_MS     = 120000UL;   // 120 seconds (2 minutes)

// -----------------------------------------------------------------------------
// 6. Gravimetric Peristaltic Pump Calibration & GA3 Dosing Safety
// -----------------------------------------------------------------------------
// Calibrated using 5 gravimetric water weighings over 10.0 s in the Web Dashboard's
// Pump Calibration Calculator. Paste the generated constant here!
// Example: 75.0 mL/min = 1.2500 mL/s -> 10.0 mL requires 8.000 s.
#ifndef PUMP_FLOW_RATE_ML_PER_SEC
#define PUMP_FLOW_RATE_ML_PER_SEC 1.2500f
#endif

constexpr float    DEFAULT_DOSE_VOLUME_ML    = 10.0f;   // Precision 10.0 mL GA3 casting spray
constexpr float    MIN_DOSE_VOLUME_ML        = 0.5f;
constexpr float    MAX_DOSE_VOLUME_ML        = 25.0f;
constexpr uint32_t PUMP_CALIBRATION_RUN_MS   = 10000UL; // Exact 10.0 s gravimetric calibration run
constexpr uint32_t DOSE_AIR_PURGE_MS         = 3000UL;  // 3.0 s post-dose mist dispersion / air-purge
constexpr uint32_t DOSE_COOLDOWN_MS          = 5000UL;  // 5.0 s lockout between consecutive doses

// HARD SAFETY CUTOFF TIMEOUT (Independent Watchdog):
// Guarantees the peristaltic pump can NEVER stick ON even in a software fault.
// Must exceed max expected single-dose time (e.g., 10 mL / 1.25 mL/s = 8.0 s) with
// a bounded safety margin (default 15.0 s).
constexpr uint32_t PUMP_MAX_ON_TIMEOUT_MS    = 15000UL;

// -----------------------------------------------------------------------------
// 7. MicroSD CSV Telemetry Logging & Display Timing
// -----------------------------------------------------------------------------
constexpr uint32_t LOG_INTERVAL_MS           = 300000UL; // 5 minutes (300,000 ms)
constexpr uint32_t DISPLAY_REFRESH_MS        = 500UL;    // 2 Hz non-blocking display redraw
constexpr uint32_t SERIAL_TELEMETRY_MS       = 2000UL;   // 0.5 Hz Serial diagnostic printout
constexpr uint32_t BUTTON_DEBOUNCE_MS        = 50UL;     // Mechanical button debounce

constexpr const char* SD_LOG_FILENAME        = "/malting_log.csv";
constexpr size_t   RAM_LOG_RING_CAPACITY     = 144;      // 12 hours of 5-min samples in RAM fallback

// -----------------------------------------------------------------------------
// 8. Local Wi-Fi AP / STA Settings (Booth Telemetry Server)
// -----------------------------------------------------------------------------
// Station (STA) credentials — leave SSID empty "" to boot directly into AP mode
// for offline competition booths.
#ifndef WIFI_STA_SSID
#define WIFI_STA_SSID ""
#endif

#ifndef WIFI_STA_PASSWORD
#define WIFI_STA_PASSWORD ""
#endif

constexpr uint32_t WIFI_STA_CONNECT_TIMEOUT_MS = 10000UL;

// SoftAP fallback / standalone booth network (default IP: 192.168.4.1)
constexpr const char* WIFI_AP_SSID           = "SmartMalt-Chamber";
constexpr const char* WIFI_AP_PASSWORD       = "malting2026";
constexpr uint16_t    HTTP_SERVER_PORT       = 80;
