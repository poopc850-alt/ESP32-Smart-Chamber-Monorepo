# Hardware Wiring, Verified GPIO Pinout & Electrical Safety Guide
# คู่มือการต่อวงจร ผังขา GPIO ที่ตรวจสอบแล้ว และความปลอดภัยทางไฟฟ้า

**Target Board:** DOIT ESP-WROOM-32 (30-Pin DevKit V1)
**Single-Source Pin Config:** [`firmware/include/config.h`](../firmware/include/config.h)
**Competition Standard:** Thailand YSC (Young Scientist Competition) & OBEC National Science Project

---

## 1. Verified GPIO Pinout Table (DOIT ESP-WROOM-32, 30-Pin)

All pin assignments below match `firmware/include/config.h` and are verified at compile time via C++ `static_assert` guards so no input-only or risky boot-strapping GPIO can ever be assigned to a high-power actuator.

| GPIO | 30-Pin Label | Config Constant | Direction | Connected Module / Function | Bus / Voltage | Notes & Hardware Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GPIO 21** | `D21` | `PIN_I2C_SDA` | Bidir (OD) | SHT31 (0x44) + 1.5" OLED (0x3C) / 16x2 LCD (0x27) | I2C (3.3V) | Shared bus; use 4.7 kΩ pull-ups to 3.3V (if breakout lacks them) |
| **GPIO 22** | `D22` | `PIN_I2C_SCL` | Output (OD) | SHT31 (0x44) + 1.5" OLED (0x3C) / 16x2 LCD (0x27) | I2C (3.3V) | Shared bus; keep leads < 30 cm away from 12V Peltier lines |
| **GPIO 4** | `D4` | `PIN_DS18B20` | Bidir (OD) | Waterproof DS18B20 (Grain-Bed Core Temp) | OneWire (3.3V) | **Mandatory 4.7 kΩ pull-up resistor** between DATA and 3.3V |
| **GPIO 5** | `D5` | `PIN_SD_CS` | Output | MicroSD Card Module — CS (Chip Select) | VSPI (3.3V) | Standard VSPI CS; **NOT** used for relays/MOSFETs |
| **GPIO 18** | `D18` | `PIN_SD_SCK` | Output | MicroSD Card Module — SCK | VSPI (3.3V) | Hardware VSPI Clock |
| **GPIO 19** | `D19` | `PIN_SD_MISO` | Input | MicroSD Card Module — MISO | VSPI (3.3V) | Hardware VSPI Master-In Slave-Out |
| **GPIO 23** | `D23` | `PIN_SD_MOSI` | Output | MicroSD Card Module — MOSI | VSPI (3.3V) | Hardware VSPI Master-Out Slave-In |
| **GPIO 25** | `D25` | `PIN_COOLER_CTRL` | Output | **2× TEC1-12706 (12V 6A)** Peltier Cooling Bank | 3.3V Logic | Safe, non-strapping, zero boot glitch -> Optocoupler Relay or IRLZ44N |
| **GPIO 26** | `D26` | `PIN_PUMP_CTRL` | Output | **12V Peristaltic GA3 Dosing Pump** (0–100 mL/min) | 3.3V Logic | Safe, non-strapping -> Optocoupler Relay or IRLZ44N + Flyback Diode |
| **GPIO 27** | `D27` | `PIN_PURGE_FAN_CTRL` | Output | **12V Screened Intake & Exhaust CO2 Purge Fans** | 3.3V Logic | Safe, non-strapping -> Optocoupler Relay or IRLZ44N + Flyback Diode |
| **GPIO 33** | `D33` | `PIN_HEATSINK_FAN_CTRL` | Output | **12V Peltier Hot-Side Heatsink Fans** | 3.3V Logic | Runs with TEC + 60 s overrun (or wire constant 12V fail-safe) |
| **GPIO 32** | `D32` | `PIN_BTN_PRESET_TOGGLE` | Input (`PULLUP`) | Booth Button: Toggle 18.0 °C / 25.0 °C Preset | 3.3V Active-LOW | Connect button between `D32` and `GND` |
| **GPIO 16** | `RX2` | `PIN_BTN_DOSE_TRIGGER` | Input (`PULLUP`) | Booth Button: Manual 10.0 mL GA3 Dose | 3.3V Active-LOW | Connect button between `RX2` and `GND` |
| **GPIO 17** | `TX2` | `PIN_BTN_PURGE_MANUAL` | Input (`PULLUP`) | Booth Button: Manual 120 s CO2 Purge | 3.3V Active-LOW | Connect button between `TX2` and `GND` |
| **GPIO 13** | `D13` | `PIN_STATUS_LED` | Output | External Status / Safety Fault Indicator LED | 3.3V via 330 Ω | Avoids strapping pin GPIO 2; 1 Hz normal, fast blink on safety lock |

---

## 2. Strictly Forbidden Pins for Actuators (DO NOT ASSIGN!)

| Forbidden Pins | Reason on ESP-WROOM-32 | Consequence if Connected to Relay / MOSFET / Pump |
| :--- | :--- | :--- |
| **GPIO 34, 35, 36 (`VP`), 39 (`VN`)** | **Input-only** pins (no output driver, no internal pull-up/pull-down) | Cannot switch a relay or MOSFET at all |
| **GPIO 0, GPIO 2** | **Boot-strapping pins** controlling UART download mode | Relay pull-up/pull-down can prevent ESP32 from booting or flashing |
| **GPIO 12 (`D12`)** | **MTDI flash voltage strapping pin** (3.3V vs 1.8V SPI flash) | Pulling HIGH at boot causes brownout/boot loop and unreadable flash |
| **GPIO 15 (`D15`)** | **Strapping pin** + outputs boot PWM signal during reset | Triggers unintended pump/relay chattering on every reset |
| **GPIO 6 – GPIO 11** | Internally wired to ESP-WROOM-32 SPI Flash memory | Crashes the MCU immediately |
| **GPIO 1 (`TX0`), GPIO 3 (`RX0`)** | USB-UART0 Serial flashing & diagnostic console | Toggles wildly during boot/serial logging; breaks USB flashing |

---

## 3. Critical Power-Stage Warning: NEVER Drive an IRF520N from 3.3V ESP32 GPIO!

> **CRITICAL HARDWARE SAFETY WARNING**
> Many inexpensive blue Arduino MOSFET breakout modules sold online use the **IRF520N** transistor.
> **DO NOT drive an IRF520N directly from an ESP32 3.3V GPIO pin!**

### Why the IRF520N Fails at 3.3V (Physics & Thermal Math)

| Parameter | **IRF520N** (FORBIDDEN at 3.3V) | **IRLZ44N** (APPROVED Logic-Level) | **12V Optocoupler Relay Module** (APPROVED) |
| :--- | :--- | :--- | :--- |
| Gate Threshold $V_{GS(th)}$ | 2.0 V – 4.0 V (barely turns on at 3.3V!) | **1.0 V – 2.0 V** (fully logic-level) | Optocoupler LED driven at 3.3V (5–10 mA) |
| Rated Full-On $V_{GS}$ | 10.0 V | **4.0 V – 5.0 V** (already low $R_{DS(on)}$ at 3.3V) | Isolated 12V coil / mechanical contacts |
| Effective $R_{DS(on)}$ at 3.3V | > 1.5 Ω – 10+ Ω (linear/ohmic region!) | ~0.030 Ω – 0.045 Ω | < 0.05 Ω contact resistance |
| Power Loss at 6A (1× TEC) | $P = 6^2 \times 2\Omega = \mathbf{72\text{ W}}$ -> **INSTANT THERMAL DESTRUCTION / FIRE HAZARD** | $P = 6^2 \times 0.035\Omega = \mathbf{1.26\text{ W}}$ (cool with TO-220 heatsink) | Negligible contact heating (use >= 15A/30A rated relay) |

### Approved Driver Options
1. **Option A — Optocoupler Relay Module (Easiest & Safest for Competition Booths):**
   - Use a **30A 1-channel optocoupler relay** (or **two 10A/15A relays** wired in parallel control, one per TEC1-12706 so each relay carries only 6A!) for the Peltier bank.
   - Use standard **10A optocoupler relays** for the 12V Peristaltic Pump (< 1A) and 12V Purge/Heatsink Fans (< 1A).
   - Set `#define ACTUATOR_ACTIVE_LOW 1` in `firmware/include/config.h` if using low-level-trigger modules (or set the module jumper to `HIGH` trigger and leave `ACTUATOR_ACTIVE_LOW 0`).
   - Verify the optocoupler input triggers reliably at 3.3V (use 3.3V-compatible `HI/LO` opto-isolated modules).
2. **Option B — Logic-Level MOSFET (`IRLZ44N`, `AOD4184`, or `IRL540N`):**
   - Use **one IRLZ44N per TEC1-12706 module** (6A each) mounted on an aluminum TO-220 heatsink.
   - Add a **220 Ω series gate resistor** between the ESP32 GPIO and MOSFET Gate (limits switching current spikes).
   - Add a **10 kΩ pull-down resistor** between MOSFET Gate and Source (`GND`) so the actuator is guaranteed **OFF** during ESP32 boot or reset when GPIOs float!
   - Set `#define ACTUATOR_ACTIVE_LOW 0` in `firmware/include/config.h`.
   - **Inductive loads (Pump & Fans):** MUST have a reverse-biased **flyback diode** (`1N5822` Schottky or `1N4007`) directly across the motor/fan `+12V` and `Drain` terminals to clamp inductive voltage spikes.

---

## 4. Power & Signal Wiring Diagram (ASCII)

```text
  AC MAINS (220V~ 50Hz Thailand, Grounded 3-Prong Plug + RCD/GFCI Strip)
       |
       v
+---------------------------------------------------------------------------+
|               12V DC 20A (240W) Enclosed Switching PSU (SMPS)             |
|   Minimum current budget:                                                 |
|     - 2x TEC1-12706 Peltier Modules  : 12.0 A continuous (6A x 2)         |
|     - 2x Hot-Side Heatsink Fans      :  0.6 A                             |
|     - 2x Screened CO2 Purge Fans     :  0.5 A                             |
|     - 1x 12V Peristaltic GA3 Pump    :  0.8 A                             |
|     - ESP32 + Sensors + OLED + SD    :  0.5 A (via 5V buck)               |
|     - TOTAL PEAK LOAD                : ~14.4 A  --> 20A PSU (>= 25% head) |
+---------------------------------------------------------------------------+
       | (+12V, 14 AWG Red)                            | (GND, 14 AWG Black)
       v                                               |
  [ 20A MAIN BLADE FUSE ]                              |
       |                                               |
       +---[ 15A FUSE ]---+---> (+12V) 2x TEC1-12706 Peltiers (parallel)
       |                  |            Each TEC (-) --> [CH1: 30A Relay or 2x IRLZ44N]
       |                  |                                  ^-- GPIO 25 (PIN_COOLER_CTRL)
       |                  |
       +---[  3A FUSE ]---+---> (+12V) 2x Hot-Side Heatsink Fans (with 1N4007 flyback)
       |                  |            Fans (-) -------> [CH4: Relay/IRLZ44N OR Direct GND]
       |                  |                                  ^-- GPIO 33 (PIN_HEATSINK_FAN_CTRL)
       |                  |
       +---[  2A FUSE ]---+---> (+12V) 12V Peristaltic GA3 Pump + [|< 1N5822 Flyback Diode]
       |                  |            Pump (-) -------> [CH2: Relay or IRLZ44N]
       |                  |                                  ^-- GPIO 26 (PIN_PUMP_CTRL)
       |                  |
       +---[  2A FUSE ]---+---> (+12V) Screened Intake & Exhaust Fans + [|< 1N4007 Flyback]
       |                  |            Fans (-) -------> [CH3: Relay or IRLZ44N]
       |                  |                                  ^-- GPIO 27 (PIN_PURGE_FAN_CTRL)
       |                  |
       +---[  2A FUSE ]---+---> [ LM2596 / MP1584 Buck Converter: 12V -> 5.0V (3A) ]
                                       | (+5V Regulated)            | (GND)
                                       v                            v
                          +---------------------------------------------------+
                          |        DOIT ESP-WROOM-32 (30-Pin DevKit V1)       |
                          |   VIN <-- +5V (NEVER feed 12V to VIN!)            |
                          |   GND <-- Star Ground Common Bus                  |
                          |   3V3 --> Logic Power Rail (SHT31, DS18B20, OLED) |
                          +---------------------------------------------------+
                             |     |     |      |           |       |       |
      +----------------------+     |     |      |           |       |       +-------------------+
      | I2C Bus (3.3V)             |     |      |           |       |                           |
      | GPIO 21 (SDA)              |     |      | OneWire   | VSPI  | Booth Buttons (to GND)    |
      | GPIO 22 (SCL)              |     |      | GPIO 4    | 5,18, | GPIO 32: Preset 18/25C    |
      v                            |     |      | +4.7kΩ PU | 19,23 | GPIO 16: Manual 10mL Dose |
+----------------+  +-----------+  |     |      v           v       | GPIO 17: Manual CO2 Purge |
| SHT31 Breakout |  | 1.5" OLED |  |     | +---------+ +---------+  | GPIO 13: LED (330Ω -> GND)|
| Chamber Air    |  | (or 16x2  |  |     | | DS18B20 | | MicroSD |  +---------------------------+
| Temp & RH (%)  |  | I2C LCD*) |  |     | | Probe   | | Module  |
| Addr: 0x44     |  | 0x3C/0x27 |  |     | | (Bed)   | | (5V/3V3)|
+----------------+  +-----------+  |     | +---------+ +---------+
                                   |     |
  *Note: Most 16x2 I2C LCD backpacks require 5V VCC; use a bidirectional
   I2C logic level shifter (3.3V <-> 5V) if switching to DISPLAY_LCD_16X2!
   Also verify whether your MicroSD module has an onboard 3.3V LDO (feed 5V
   to VCC) or direct 3.3V input (feed 3.3V to VCC).

  MOSFET Low-Side Switch Detail (per IRLZ44N channel, if using Option B):

    ESP32 GPIO (25/26/27/33) ---[ 220 Ω ]---+---> Gate (G)   [ IRLZ44N ]
                                            |                Drain (D) ---> Load (-) + Flyback Anode
                                         [10 kΩ]             Source (S) --> Star GND (14 AWG)
                                            |
                                           GND
```

---

## 5. Wire Gauge & Thermal Engineering Guidelines

- **12V Main PSU to Distribution Block (up to 20A):** Minimum **14 AWG** (2.08 mm²) stranded copper wire.
- **Individual TEC1-12706 Branch (6A each):** Minimum **16 AWG** (1.31 mm²) silicone/PVC wire.
- **Peristaltic Pump & Fans (< 1A):** **20–22 AWG** stranded wire.
- **3.3V Sensors & I2C/SPI Signals:** **24–26 AWG** twisted-pair or shielded cable; keep DS18B20 & I2C wiring physically separated from 12V TEC power wires to prevent EMI noise.
- **TEC1-12706 Mounting:**
  - Always apply a thin, even layer of non-conductive thermal paste (e.g., MX-4 / HY510) on **both** the hot side and cold side.
  - **NEVER power a TEC1-12706 without its hot-side heatsink AND cooling fan mounted!** Without a heatsink, a TEC1-12706 reaches > 130 °C in under 15 seconds, melting its internal Bi₂Te₃ solder joints permanently.
  - Place a closed-cell neoprene/EVA foam gasket around the TEC perimeter so hot-side exhaust air cannot leak back into the cold chamber.

---

## 6. Electrical & Science Fair Booth Safety Checklist

Complete **every checkbox** before applying 220V AC power at the laboratory or YSC/OBEC exhibition booth:

### A. Pre-Power-On Multimeter Verification (Power OFF)
- [ ] **No 12V-to-GND Short:** Continuity/resistance check across 12V bus shows > 10 Ω (not dead short).
- [ ] **Buck Converter Pre-Adjusted:** Disconnect ESP32 first; power 12V -> buck converter and trim/verify output is **5.00 V ± 0.10 V** before ever plugging into ESP32 `VIN`.
- [ ] **No 12V on 3.3V Rail:** Confirm zero continuity between `+12V` and ESP32 `3V3` / GPIO pins.
- [ ] **MOSFET Gate Check (if using IRLZ44N):** Verify 10 kΩ pull-down resistor between Gate and Source on every channel, and confirm NO **IRF520N** modules are installed.
- [ ] **Flyback Diodes Polarity:** Verify stripe (cathode) of `1N5822`/`1N4007` points toward `+12V` across the peristaltic pump and fan terminals (backwards diode will cause a short!).
- [ ] **DS18B20 Pull-Up:** Confirm 4.7 kΩ resistor is installed between `GPIO 4` (yellow/data) and `3.3V` (red).

### B. Enclosure, Moisture & GA3 Chemical Safety
- [ ] **Liquid/Electronics Separation:** All 12V PSU, relays/MOSFETs, and ESP32 electronics are mounted in an IP54-rated dry junction box **above** or **laterally isolated** from the wet germination tray and GA3 solution reservoir (drip-loop cables downward before entering the electronics box!).
- [ ] **Screened Air Vents:** Fine stainless/nylon mesh screen installed over both intake and exhaust CO2 purge fans to block fruit flies and mold spores.
- [ ] **Strain Relief & Covered AC Terminals:** 220V AC mains terminals on the 12V 20A SMPS have a finger-safe acrylic/plastic terminal cover and cable gland strain relief; plug into a circuit with an **RCD/ELCB** safety breaker.
- [ ] **GA3 Solution Handling:** Label the Gibberellic Acid (GA3) reservoir clearly (concentration in ppm, preparation date, student team name); keep food-grade silicone peristaltic tubing securely clamped so spray mist targets only the grain bed.

### C. Software & Actuator Fail-Safe Test (First Power-Up)
- [ ] **Safe Boot Test:** Press ESP32 `EN` (reset) button — confirm TEC Peltiers, Pump, and Purge Fans stay **OFF** throughout boot (zero glitching).
- [ ] **Thermal Hot-Side Check:** Run cooling for 5 minutes and verify hot-side aluminum heatsinks stay comfortably warm (< 50 °C) and heatsink fans spin freely without obstruction.
- [ ] **Peristaltic Pump Hard Cutoff Test:** Verify `PUMP_MAX_ON_TIMEOUT_MS` (15 s) and emergency stop (`estop` Serial command or dashboard Emergency Stop button) immediately de-energize `GPIO 26`.
- [ ] **MicroSD Logging Verification:** After 5 minutes (or immediately at boot `t=0`), confirm `/malting_log.csv` exists on the MicroSD card with header `timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml`.
