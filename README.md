# ESP32 Smart Malting & Precision GA3 Dosing Chamber
### ตู้ควบคุมการเพาะมอลต์อัจฉริยะและระบบจ่ายสารจิบเบอเรลลิก (GA3) ความแม่นยำสูง (YSC / OBEC Edition)

A complete, competition-ready monorepo combining **100% non-blocking ESP32 embedded firmware**, **verified hardware wiring & electrical safety documentation**, and a **bilingual (TH/EN) laboratory telemetry web dashboard** built for Thailand's Young Scientist Competition (YSC) and OBEC National Science Project exhibitions.

---

## Monorepo Structure

```text
ESP32-Smart-Chamber-Monorepo/
├── firmware/                          # PlatformIO (Arduino) project for DOIT ESP-WROOM-32 (30-pin)
│   ├── platformio.ini                 # 4 build targets: esp32doit, esp32doit_lcd1602, esp32doit_sim, native
│   ├── include/
│   │   └── config.h                   # Single-source GPIO pinout + compile-time static_assert safety guards
│   ├── lib/chamber_core/              # Pure C++17 portable control logic (testable natively on PC)
│   │   ├── chamber_types.h            # Shared telemetry & state structs
│   │   ├── thermal_controller.{h,cpp} # Closed-loop hysteresis (18.0±0.5 °C & 25.0±0.5 °C presets)
│   │   ├── purge_scheduler.{h,cpp}    # Non-blocking CO2 air-rest purge (120 s every 3 hours)
│   │   ├── dosing_controller.{h,cpp}  # Gravimetric 10.0 mL GA3 dosing + air-purge + hard safety cutoff
│   │   ├── telemetry_formatter.{h,cpp}# Exact 7-column CSV & zero-heap JSON serializer + RAM ring buffer
│   │   └── simulation_model.{h,cpp}   # Physics-informed mock chamber for SIMULATION_MODE=1
│   ├── src/
│   │   ├── main.cpp                   # 100% non-blocking millis() main loop (ZERO delay() calls)
│   │   ├── sensors.{h,cpp}            # SHT31 (I2C) + async non-blocking DS18B20 (OneWire)
│   │   ├── display_ui.{h,cpp}         # Compile-time switch: 1.5" I2C OLED (U8g2) or 16x2 I2C LCD
│   │   ├── sd_logger.{h,cpp}          # MicroSD SPI CSV logger every 5 min + RAM fallback
│   │   ├── web_api.{h,cpp}            # Local Wi-Fi AP/STA JSON & CSV server with CORS
│   │   └── button_input.{h,cpp}       # Non-blocking debounced booth pushbuttons
│   └── test/test_native/
│       └── test_chamber_logic.cpp     # Native C++17 unit test suite (115 assertions)
├── dashboard/                         # Vite + React + TypeScript + Tailwind CSS + Recharts Web App
│   └── src/
│       ├── components/                # HeaderBar, SourceControlBar, StatusCards, TelemetryCharts,
│       │                              # PumpCalibrationCalculator, EventLogTable
│       ├── i18n/translations.ts       # Complete Thai (ไทย) & English (EN) translations
│       ├── utils/                     # MicroSD CSV parser/exporter, 72h Demo simulator, calibration math
│       └── __tests__/                 # Vitest unit test suite
├── docs/
│   └── WIRING_PINOUT.md               # Verified GPIO pinout table, IRF520N warning, ASCII power diagram & safety checklist
└── scripts/
    └── verify_firmware.py             # Automated firmware static audit, native test runner & syntax verifier
```

---

## Key Engineering Highlights

### 1. Hardware & Electrical Safety (`docs/WIRING_PINOUT.md` & `firmware/include/config.h`)
- **Single-Source GPIO Safety:** All pins live in `firmware/include/config.h` and are checked at compile time with `static_assert` so input-only pins (`GPIO 34–39`), risky boot-strapping pins (`GPIO 0, 2, 12, 15`), SPI flash pins (`GPIO 6–11`), and UART0 (`GPIO 1, 3`) can **never** be assigned to relays, MOSFETs, or the peristaltic pump.
- **IRF520N Warning:** Explicitly documents why **IRF520N MUST NOT be driven directly from 3.3V ESP32 GPIO** (risk of linear-region overheating at 6–12 A) and specifies **12V optocoupler relay modules** or logic-level **IRLZ44N MOSFETs** with 220 Ω gate resistors, 10 kΩ pull-downs, and flyback diodes.

### 2. Non-Blocking Control Logic (`firmware/`)
- **Zero `delay()` in `loop()`:** Uses unsigned `millis()` wrap-safe scheduling and asynchronous DS18B20 conversion (`setWaitForConversion(false)`).
- **Closed-Loop Thermal Control:** 1 Hz SHT31 (air temp/RH) + DS18B20 (grain-bed core temp) hysteresis targeting **18.0 ± 0.5 °C** with toggleable **25.0 ± 0.5 °C** ambient-comparison preset, grain-bed overheat override, dual-sensor failsafe, and 60 s heatsink fan post-cool overrun.
- **CO2 Air-Rest Purging:** Runs screened 12V intake & exhaust fans for **120 s every 3 hours** (configurable).
- **Precision GA3 Dosing & Hard Safety Cutoff:** Calculates exact runtime for **10.0 mL** from gravimetric `PUMP_FLOW_RATE_ML_PER_SEC`, runs a post-dose air-purge cycle, and enforces an independent **`PUMP_MAX_ON_TIMEOUT_MS` (15 s)** hard cutoff watchdog so the pump can never stick ON.
- **MicroSD CSV Logging (Every 5 Minutes):**
  ```csv
  timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml
  ```
- **Local Booth Wi-Fi API & `SIMULATION_MODE`:** Boots into SoftAP (`SmartMalt-Chamber` / `malting2026` at `192.168.4.1`) or STA mode serving `GET /api/status`, `GET /api/logs.csv`, and POST actuator controls with full CORS support. Build with `esp32doit_sim` (`-DSIMULATION_MODE=1`) to stream realistic mock sensor telemetry without hardware attached.

### 3. Lab Telemetry Dashboard (`dashboard/`)
- **Three Seamless Data Sources:**
  1. **Demo Mode (72h Malting Run):** Instant realistic 72-hour 5-minute dataset showing 18.0 ± 0.5 °C stability, 24 periodic CO2 purge dips, and 3× 10.0 mL GA3 casting markers.
  2. **Live ESP32 Wi-Fi Mode:** Polls `http://192.168.4.1/api/status` & `/api/logs.csv` with live preset/dose/purge/E-STOP controls.
  3. **MicroSD CSV Drag-and-Drop Playback:** Drop `/malting_log.csv` directly into the browser for full statistical audit and timestamp scrubbing.
- **Gravimetric Pump Calibration Calculator:** Enter 5 water weights (g) dispensed over 10.0 s to compute mean flow rate (`mL/s` & `mL/min`), standard deviation, CV%, `% Error`, exact 10.0 mL runtime, recommended safety timeout, and a copyable `#define PUMP_FLOW_RATE_ML_PER_SEC` snippet for `config.h`.
- **Mobile-First Lab Aesthetic + TH/EN Language Toggle.**

---

## Quick Start & Automated Verification

### Firmware Verification & Build
```bash
# Run automated static checks, 115 native C++17 unit tests, and multi-variant syntax checks
python3 scripts/verify_firmware.py

# If PlatformIO CLI is installed:
pio run -d firmware                       # Production (1.5" I2C OLED)
pio run -d firmware -e esp32doit_lcd1602  # 16x2 I2C LCD build
pio run -d firmware -e esp32doit_sim      # SIMULATION_MODE=1 build
```

### Dashboard Tests, Build & Dev Server
```bash
cd dashboard
npm install
npm test        # Runs Vitest unit test suite
npm run build   # TypeScript check + Vite production bundle
npm run dev     # Starts local dev server on http://localhost:5173
```
