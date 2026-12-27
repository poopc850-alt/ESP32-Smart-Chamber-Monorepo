#include "button_input.h"

#include <Arduino.h>

DebouncedButton::DebouncedButton(uint8_t pin, uint32_t debounceMs)
    : pin_(pin), debounceMs_(debounceMs) {}

void DebouncedButton::begin() {
    pinMode(pin_, INPUT_PULLUP);
    const bool initial = (digitalRead(pin_) == HIGH);
    lastRawState_ = initial;
    stableState_ = initial;
    lastTransitionMs_ = millis();
}

bool DebouncedButton::wasPressed(uint32_t nowMs) {
    const bool raw = (digitalRead(pin_) == HIGH);
    if (raw != lastRawState_) {
        lastRawState_ = raw;
        lastTransitionMs_ = nowMs;
    }

    if (static_cast<uint32_t>(nowMs - lastTransitionMs_) >= debounceMs_) {
        if (raw != stableState_) {
            stableState_ = raw;
            if (!stableState_) {
                return true;  // Falling edge (active LOW button press)
            }
        }
    }
    return false;
}
