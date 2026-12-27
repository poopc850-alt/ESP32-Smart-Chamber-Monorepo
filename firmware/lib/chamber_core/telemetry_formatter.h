#pragma once

#include <stddef.h>
#include <stdint.h>
#include "chamber_types.h"

namespace chamber {

constexpr const char* TELEMETRY_CSV_HEADER =
    "timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml";

// Formats one TelemetryRow into CSV (without trailing newline). Returns chars written.
int formatCsvRow(const TelemetryRow& row, char* outBuf, size_t outSize);

// Formats full ChamberStatus snapshot as compact deterministic JSON for /api/status.
// Zero dynamic heap allocations for 72h+ continuous stability.
int formatStatusJson(const ChamberStatus& status, char* outBuf, size_t outSize);

// Fixed-capacity circular buffer for in-RAM telemetry backup (used in SIMULATION_MODE
// or when MicroSD is absent so /api/logs.csv remains functional).
template <size_t Capacity>
class TelemetryRingBuffer {
public:
    void push(const TelemetryRow& row) {
        const size_t idx = (head_ + count_) % Capacity;
        if (count_ == Capacity) {
            head_ = (head_ + 1) % Capacity;
        } else {
            ++count_;
        }
        rows_[idx] = row;
    }

    size_t size() const { return count_; }
    size_t capacity() const { return Capacity; }
    bool empty() const { return count_ == 0; }

    void clear() {
        head_ = 0;
        count_ = 0;
    }

    const TelemetryRow& at(size_t index) const {
        return rows_[(head_ + index) % Capacity];
    }

private:
    TelemetryRow rows_[Capacity];
    size_t       head_  = 0;
    size_t       count_ = 0;
};

}  // namespace chamber
