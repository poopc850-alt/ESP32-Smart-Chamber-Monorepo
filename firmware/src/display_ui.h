#pragma once

#include <stdint.h>
#include "chamber_types.h"
#include "config.h"

#if DISPLAY_TYPE == DISPLAY_OLED_1_5
#include <U8g2lib.h>
#elif DISPLAY_TYPE == DISPLAY_LCD_16X2
#include <LiquidCrystal_I2C.h>
#else
#error "Unsupported DISPLAY_TYPE in config.h (use DISPLAY_OLED_1_5 or DISPLAY_LCD_16X2)"
#endif

class DisplayUI {
public:
    DisplayUI();

    void begin(uint32_t nowMs);

    // Non-blocking periodic redraw (refreshes every DISPLAY_REFRESH_MS)
    void update(const chamber::ChamberStatus& status, const char* ipText, uint32_t nowMs);

private:
    uint32_t lastRefreshMs_ = 0;
    uint32_t lastPageFlipMs_ = 0;
    uint8_t  lcdPage_        = 0;

#if DISPLAY_TYPE == DISPLAY_OLED_1_5
#if OLED_CONTROLLER_VARIANT == 1
    U8G2_SH1107_SEEED_128X128_F_HW_I2C display_;
#elif OLED_CONTROLLER_VARIANT == 2
    U8G2_SSD1327_MIDAS_128X128_F_HW_I2C display_;
#else
    U8G2_SSD1306_128X64_NONAME_F_HW_I2C display_;
#endif
#elif DISPLAY_TYPE == DISPLAY_LCD_16X2
    LiquidCrystal_I2C lcd_;
#endif
};
