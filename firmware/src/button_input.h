#pragma once

#include <stdint.h>

class DebouncedButton {
public:
    explicit DebouncedButton(uint8_t pin, uint32_t debounceMs = 50UL);

    void begin();

    // Non-blocking poll; returns true once per clean falling-edge press (active LOW)
    bool wasPressed(uint32_t nowMs);

private:
    uint8_t  pin_;
    uint32_t debounceMs_;
    bool     lastRawState_    = true;
    bool     stableState_     = true;
    uint32_t lastTransitionMs_ = 0;
};
