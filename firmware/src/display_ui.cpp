#include "display_ui.h"

#include <cstdio>

DisplayUI::DisplayUI()
#if DISPLAY_TYPE == DISPLAY_OLED_1_5
    : display_(U8G2_R0, U8X8_PIN_NONE)
#elif DISPLAY_TYPE == DISPLAY_LCD_16X2
    : lcd_(I2C_ADDR_LCD1602, 16, 2)
#endif
{}

void DisplayUI::begin(uint32_t nowMs) {
    lastRefreshMs_ = nowMs;
    lastPageFlipMs_ = nowMs;

#if DISPLAY_TYPE == DISPLAY_OLED_1_5
    display_.setI2CAddress(static_cast<uint8_t>(I2C_ADDR_OLED << 1));
    display_.begin();
    display_.clearBuffer();
    display_.setFont(u8g2_font_6x12_tf);
    display_.drawStr(6, 24, "SMART MALTING");
    display_.drawStr(6, 40, "GA3 CHAMBER v1.0");
    display_.drawStr(6, 56, "Booting...");
    display_.sendBuffer();
#elif DISPLAY_TYPE == DISPLAY_LCD_16X2
    lcd_.init();
    lcd_.backlight();
    lcd_.setCursor(0, 0);
    lcd_.print("SMART MALTING   ");
    lcd_.setCursor(0, 1);
    lcd_.print("GA3 CHAMBER BOOT");
#endif
}

void DisplayUI::update(const chamber::ChamberStatus& s, const char* ipText, uint32_t nowMs) {
    if (static_cast<uint32_t>(nowMs - lastRefreshMs_) < DISPLAY_REFRESH_MS) {
        return;
    }
    lastRefreshMs_ = nowMs;

    char line[32];

#if DISPLAY_TYPE == DISPLAY_OLED_1_5
    display_.clearBuffer();

    // Header bar
    display_.setFont(u8g2_font_6x10_tf);
    std::snprintf(line, sizeof(line), "MALT %.1fC%s",
                  static_cast<double>(s.setpointC),
                  s.simulationMode ? " [SIM]" : "");
    display_.drawStr(2, 10, line);
    display_.drawHLine(0, 13, 128);

    // Primary Air Temperature & RH
    display_.setFont(u8g2_font_7x14B_tf);
    if (s.airSensorOk) {
        std::snprintf(line, sizeof(line), "AIR: %5.2f C", static_cast<double>(s.airTempC));
    } else {
        std::snprintf(line, sizeof(line), "AIR: FAULT");
    }
    display_.drawStr(2, 30, line);

    if (s.bedSensorOk) {
        std::snprintf(line, sizeof(line), "BED: %5.2f C", static_cast<double>(s.bedTempC));
    } else {
        std::snprintf(line, sizeof(line), "BED: FAULT");
    }
    display_.drawStr(2, 47, line);

    display_.setFont(u8g2_font_6x12_tf);
    std::snprintf(line, sizeof(line), "RH : %4.1f %%  SD:%s",
                  static_cast<double>(s.rhPct),
                  s.sdReady ? "OK" : "--");
    display_.drawStr(2, 62, line);

#if OLED_CONTROLLER_VARIANT != 3
    // Extended 128x128 1.5" OLED layout
    display_.drawHLine(0, 67, 128);

    std::snprintf(line, sizeof(line), "TEC:%s  PURGE:%s",
                  s.coolerOn ? "ON " : "OFF",
                  s.purgeOn ? "ON " : "OFF");
    display_.drawStr(2, 81, line);

    if (s.pumpSafetyTripped) {
        std::snprintf(line, sizeof(line), "PUMP: SAFETY LOCK!");
    } else {
        std::snprintf(line, sizeof(line), "GA3:%s %.1fmL",
                      s.pumpOn ? "RUN" : "RDY",
                      static_cast<double>(s.totalDosedMl));
    }
    display_.drawStr(2, 95, line);

    const uint32_t nextMin = s.nextPurgeInS / 60UL;
    std::snprintf(line, sizeof(line), "Next CO2: %lum", static_cast<unsigned long>(nextMin));
    display_.drawStr(2, 109, line);

    std::snprintf(line, sizeof(line), "IP:%s", ipText ? ipText : "0.0.0.0");
    display_.drawStr(2, 124, line);
#endif

    display_.sendBuffer();

#elif DISPLAY_TYPE == DISPLAY_LCD_16X2
    if (static_cast<uint32_t>(nowMs - lastPageFlipMs_) >= 4000UL) {
        lastPageFlipMs_ = nowMs;
        lcdPage_ = (lcdPage_ + 1) % 2;
    }

    if (lcdPage_ == 0) {
        std::snprintf(line, sizeof(line), "A:%4.1fC B:%4.1fC ",
                      static_cast<double>(s.airTempC),
                      static_cast<double>(s.bedTempC));
        lcd_.setCursor(0, 0);
        lcd_.print(line);

        std::snprintf(line, sizeof(line), "RH:%2.0f%% C:%d P:%d%c ",
                      static_cast<double>(s.rhPct),
                      s.coolerOn ? 1 : 0,
                      s.purgeOn ? 1 : 0,
                      s.pumpSafetyTripped ? '!' : ' ');
        lcd_.setCursor(0, 1);
        lcd_.print(line);
    } else {
        std::snprintf(line, sizeof(line), "SP:%4.1fC D:%4.1f ",
                      static_cast<double>(s.setpointC),
                      static_cast<double>(s.totalDosedMl));
        lcd_.setCursor(0, 0);
        lcd_.print(line);

        std::snprintf(line, sizeof(line), "%-16.16s", ipText ? ipText : "NO WIFI");
        lcd_.setCursor(0, 1);
        lcd_.print(line);
    }
#endif
}
