#!/usr/bin/env python3
"""
Automated Firmware Verification Script for ESP32 Smart Malting Chamber.
1. Validates platformio.ini environments, board, framework, and library dependencies.
2. Enforces static safety rules: zero delay() calls in firmware, no forbidden actuator GPIOs.
3. Compiles and runs native C++17 unit tests (firmware/test/test_native/test_chamber_logic.cpp).
4. Syntax-checks all ESP32 Arduino sources (firmware/src/*.cpp) across OLED, LCD1602, and
   SIMULATION_MODE builds using lightweight Arduino API stubs (or runs `pio run` if installed).
"""

from __future__ import annotations

import configparser
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIRMWARE = ROOT / "firmware"
CORE_DIR = FIRMWARE / "lib" / "chamber_core"
SRC_DIR = FIRMWARE / "src"
INC_DIR = FIRMWARE / "include"


def fail(msg: str) -> None:
    print(f"[FAIL] {msg}", file=sys.stderr)
    sys.exit(1)


def check_platformio_ini() -> None:
    ini_path = FIRMWARE / "platformio.ini"
    if not ini_path.exists():
        fail("firmware/platformio.ini not found")

    cfg = configparser.ConfigParser(interpolation=None)
    cfg.read(ini_path, encoding="utf-8")

    for env in ("env:esp32doit", "env:esp32doit_lcd1602", "env:esp32doit_sim", "env:native"):
        if env not in cfg:
            fail(f"Missing PlatformIO environment [{env}]")

    prod = cfg["env:esp32doit"]
    assert prod.get("board") == "esp32doit-devkit-v1", "Board must be esp32doit-devkit-v1"
    assert prod.get("framework") == "arduino", "Framework must be arduino"

    lib_deps_text = cfg["common"].get("lib_deps_esp32", "")
    required_libs = [
        "Adafruit SHT31 Library",
        "OneWire",
        "DallasTemperature",
        "U8g2",
        "LiquidCrystal_I2C",
    ]
    for lib in required_libs:
        if lib not in lib_deps_text:
            fail(f"Required library '{lib}' missing from platformio.ini")

    print("[OK] platformio.ini validated (DOIT ESP-WROOM-32, Arduino framework, 5 libraries, 4 envs)")


def check_static_rules() -> None:
    # 1. Verify ZERO delay() calls across firmware/src and firmware/lib
    delay_pattern = re.compile(r"\bdelay(?:Microseconds)?\s*\(")
    for folder in (SRC_DIR, CORE_DIR):
        for path in sorted(folder.glob("*.[ch]*")):
            text = path.read_text(encoding="utf-8")
            # Strip C++ single-line and block comments before checking
            stripped = re.sub(r"//.*", "", text)
            stripped = re.sub(r"/\*.*?\*/", "", stripped, flags=re.S)
            if delay_pattern.search(stripped):
                fail(f"Blocking delay() found in {path.relative_to(ROOT)}")

    # 2. Verify actuator pins in include/config.h are never input-only (34-39) or strapping (0,2,12,15)
    config_text = (INC_DIR / "config.h").read_text(encoding="utf-8")
    forbidden_actuator_pins = {0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 15, 34, 35, 36, 39}
    for name in ("PIN_COOLER_CTRL", "PIN_PUMP_CTRL", "PIN_PURGE_FAN_CTRL", "PIN_HEATSINK_FAN_CTRL"):
        match = re.search(rf"{name}\s*=\s*(\d+)", config_text)
        if not match:
            fail(f"Missing actuator pin constant {name} in config.h")
        pin = int(match.group(1))
        if pin in forbidden_actuator_pins:
            fail(f"Actuator {name} uses forbidden GPIO {pin}")

    for macro in ("SIMULATION_MODE", "DISPLAY_TYPE", "PUMP_FLOW_RATE_ML_PER_SEC"):
        if macro not in config_text:
            fail(f"Required config flag {macro} missing from config.h")

    print("[OK] Static rules passed (zero delay() calls, all actuator GPIOs verified safe)")


def run_native_cpp_tests() -> None:
    core_sources = sorted(str(p) for p in CORE_DIR.glob("*.cpp"))
    test_src = str(FIRMWARE / "test" / "test_native" / "test_chamber_logic.cpp")
    with tempfile.TemporaryDirectory() as tmp:
        out_bin = os.path.join(tmp, "test_chamber_logic")
        cmd = [
            "g++",
            "-std=c++17",
            "-Wall",
            "-Wextra",
            "-Werror",
            f"-I{INC_DIR}",
            f"-I{CORE_DIR}",
            test_src,
            *core_sources,
            "-o",
            out_bin,
        ]
        subprocess.run(cmd, check=True)
        subprocess.run([out_bin], check=True)


def write_arduino_stubs(stub_dir: Path) -> None:
    """Create minimal header stubs so g++ can syntax- and type-check ESP32 Arduino sources."""
    (stub_dir / "Arduino.h").write_text(
        """#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string>
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define F(s) (s)
struct String : std::string {
    using std::string::string;
    String(const char* s) : std::string(s ? s : "") {}
    float toFloat() const { return std::stof(*this); }
    bool operator==(const char* rhs) const { return std::string::compare(rhs) == 0; }
};
inline void pinMode(uint8_t, uint8_t) {}
inline void digitalWrite(uint8_t, uint8_t) {}
inline int digitalRead(uint8_t) { return LOW; }
inline uint32_t millis() { return 0; }
struct HardwareSerial {
    void begin(unsigned long) {}
    int available() { return 0; }
    int read() { return -1; }
    template <typename T> void print(const T&) {}
    template <typename T> void println(const T&) {}
};
extern HardwareSerial Serial;
""",
        encoding="utf-8",
    )

    (stub_dir / "Wire.h").write_text(
        """#pragma once
#include <stdint.h>
struct TwoWire { bool begin(int, int) { return true; } };
extern TwoWire Wire;
""",
        encoding="utf-8",
    )

    (stub_dir / "SPI.h").write_text(
        """#pragma once
#include <stdint.h>
struct SPIClass { void begin(int8_t, int8_t, int8_t, int8_t) {} };
extern SPIClass SPI;
""",
        encoding="utf-8",
    )

    (stub_dir / "SD.h").write_text(
        """#pragma once
#include <stdint.h>
#include <stddef.h>
#define FILE_READ "r"
#define FILE_WRITE "w"
#define FILE_APPEND "a"
struct File {
    operator bool() const { return true; }
    size_t size() const { return 0; }
    void println(const char*) {}
    void flush() {}
    void close() {}
};
struct SDFS {
    bool begin(uint8_t) { return true; }
    bool exists(const char*) { return true; }
    File open(const char*, const char* = FILE_READ) { return File{}; }
};
extern SDFS SD;
""",
        encoding="utf-8",
    )

    (stub_dir / "WiFi.h").write_text(
        """#pragma once
#include <stdint.h>
enum { WIFI_STA = 1, WIFI_AP = 2, WL_CONNECTED = 3 };
struct IPAddress { uint8_t operator[](int) const { return 0; } };
struct WiFiClass {
    void mode(int) {}
    void begin(const char*, const char*) {}
    void disconnect(bool = false) {}
    bool softAP(const char*, const char*) { return true; }
    int status() { return WL_CONNECTED; }
    IPAddress localIP() { return IPAddress{}; }
    IPAddress softAPIP() { return IPAddress{}; }
};
extern WiFiClass WiFi;
""",
        encoding="utf-8",
    )

    (stub_dir / "WebServer.h").write_text(
        """#pragma once
#include <Arduino.h>
#include <SD.h>
#include <functional>
enum HTTPMethod { HTTP_GET, HTTP_POST, HTTP_OPTIONS };
constexpr size_t CONTENT_LENGTH_UNKNOWN = static_cast<size_t>(-1);
class WebServer {
public:
    explicit WebServer(uint16_t) {}
    void begin() {}
    void handleClient() {}
    void on(const char*, HTTPMethod, std::function<void()>) {}
    void onNotFound(std::function<void()>) {}
    HTTPMethod method() const { return HTTP_GET; }
    bool hasArg(const char*) const { return false; }
    String arg(const char*) const { return String(""); }
    void sendHeader(const char*, const char*) {}
    void setContentLength(size_t) {}
    void send(int, const char*, const char*) {}
    void sendContent(const char*) {}
    size_t streamFile(File&, const char*) { return 0; }
};
""",
        encoding="utf-8",
    )

    (stub_dir / "Adafruit_SHT31.h").write_text(
        """#pragma once
#include <stdint.h>
class Adafruit_SHT31 {
public:
    bool begin(uint8_t = 0x44) { return true; }
    void heater(bool) {}
    float readTemperature() { return 18.0f; }
    float readHumidity() { return 90.0f; }
};
""",
        encoding="utf-8",
    )

    (stub_dir / "OneWire.h").write_text(
        """#pragma once
#include <stdint.h>
class OneWire {
public:
    explicit OneWire(uint8_t) {}
};
""",
        encoding="utf-8",
    )

    (stub_dir / "DallasTemperature.h").write_text(
        """#pragma once
#include <stdint.h>
#include "OneWire.h"
class DallasTemperature {
public:
    explicit DallasTemperature(OneWire*) {}
    void begin() {}
    uint8_t getDeviceCount() { return 1; }
    void setResolution(uint8_t) {}
    void setWaitForConversion(bool) {}
    void requestTemperatures() {}
    float getTempCByIndex(uint8_t) { return 18.2f; }
};
""",
        encoding="utf-8",
    )

    (stub_dir / "U8g2lib.h").write_text(
        """#pragma once
#include <stdint.h>
#define U8G2_R0 0
#define U8X8_PIN_NONE 255
extern const uint8_t u8g2_font_6x10_tf[];
extern const uint8_t u8g2_font_6x12_tf[];
extern const uint8_t u8g2_font_7x14B_tf[];
class U8G2Stub {
public:
    U8G2Stub(int, uint8_t) {}
    void setI2CAddress(uint8_t) {}
    void begin() {}
    void clearBuffer() {}
    void setFont(const uint8_t*) {}
    void drawStr(int, int, const char*) {}
    void drawHLine(int, int, int) {}
    void sendBuffer() {}
};
using U8G2_SH1107_SEEED_128X128_F_HW_I2C = U8G2Stub;
using U8G2_SSD1327_MIDAS_128X128_F_HW_I2C = U8G2Stub;
using U8G2_SSD1306_128X64_NONAME_F_HW_I2C = U8G2Stub;
""",
        encoding="utf-8",
    )

    (stub_dir / "LiquidCrystal_I2C.h").write_text(
        """#pragma once
#include <stdint.h>
class LiquidCrystal_I2C {
public:
    LiquidCrystal_I2C(uint8_t, uint8_t, uint8_t) {}
    void init() {}
    void backlight() {}
    void setCursor(uint8_t, uint8_t) {}
    void print(const char*) {}
};
""",
        encoding="utf-8",
    )


def syntax_check_esp32_sources() -> None:
    variants = [
        ("esp32doit (HW + 1.5\" OLED)", ["-DSIMULATION_MODE=0", "-DDISPLAY_TYPE=DISPLAY_OLED_1_5"]),
        ("esp32doit_lcd1602 (HW + 16x2 LCD)", ["-DSIMULATION_MODE=0", "-DDISPLAY_TYPE=DISPLAY_LCD_16X2"]),
        ("esp32doit_sim (SIMULATION_MODE + OLED)", ["-DSIMULATION_MODE=1", "-DDISPLAY_TYPE=DISPLAY_OLED_1_5"]),
    ]
    src_files = sorted(str(p) for p in SRC_DIR.glob("*.cpp"))

    with tempfile.TemporaryDirectory() as tmp:
        stub_dir = Path(tmp)
        write_arduino_stubs(stub_dir)

        for label, flags in variants:
            for src in src_files:
                cmd = [
                    "g++",
                    "-fsyntax-only",
                    "-std=c++17",
                    "-Wall",
                    "-Wextra",
                    "-Werror",
                    f"-I{stub_dir}",
                    f"-I{INC_DIR}",
                    f"-I{CORE_DIR}",
                    f"-I{SRC_DIR}",
                    *flags,
                    src,
                ]
                subprocess.run(cmd, check=True)
            print(f"[OK] C++17 syntax & type-check passed for {label} ({len(src_files)} files)")


def main() -> None:
    check_platformio_ini()
    check_static_rules()
    run_native_cpp_tests()

    pio = shutil.which("pio") or shutil.which("platformio")
    if pio:
        print(f"[INFO] PlatformIO detected at {pio}; running `pio run`...")
        subprocess.run([pio, "run", "-d", str(FIRMWARE)], check=True)
        print("[OK] `pio run` compiled cleanly!")
    else:
        print("[INFO] PlatformIO CLI not installed in container; running strict g++ syntax verification across all build variants...")
        syntax_check_esp32_sources()

    print("\n=== ALL FIRMWARE VERIFICATION CHECKS PASSED ===")


if __name__ == "__main__":
    main()
