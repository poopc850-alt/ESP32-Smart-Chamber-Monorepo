#pragma once

#include <stdint.h>
#include "chamber_types.h"
#include "config.h"
#include "telemetry_formatter.h"

class SdTelemetryLogger {
public:
    SdTelemetryLogger() = default;

    bool begin();

    // Appends one telemetry row to MicroSD CSV (if ready) and always mirrors
    // into the RAM ring buffer for /api/logs.csv resilience.
    bool logRow(const chamber::TelemetryRow& row);

    bool isSdReady() const { return sdReady_; }
    uint32_t loggedRowCount() const { return loggedCount_; }

    const chamber::TelemetryRingBuffer<RAM_LOG_RING_CAPACITY>& ringBuffer() const {
        return ring_;
    }

private:
    bool ensureHeader();

    bool     sdReady_     = false;
    uint32_t loggedCount_ = 0;
    chamber::TelemetryRingBuffer<RAM_LOG_RING_CAPACITY> ring_;
};
