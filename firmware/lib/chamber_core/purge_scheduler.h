#pragma once

#include <stdint.h>

namespace chamber {

struct PurgeConfig {
    uint32_t intervalMs = 10800000UL;  // 3 hours
    uint32_t durationMs = 120000UL;    // 120 seconds
};

class PurgeScheduler {
public:
    explicit PurgeScheduler(const PurgeConfig& cfg = PurgeConfig{});

    void begin(uint32_t nowMs);
    void update(uint32_t nowMs);

    // Manually initiate a full CO2 air-rest purge cycle (resets periodic timer)
    bool triggerManual(uint32_t nowMs);

    bool isActive() const { return active_; }
    uint32_t purgeCount() const { return purgeCount_; }

    uint32_t remainingPurgeMs(uint32_t nowMs) const;
    uint32_t msUntilNextPurge(uint32_t nowMs) const;

    uint32_t intervalMs() const { return cfg_.intervalMs; }
    uint32_t durationMs() const { return cfg_.durationMs; }

private:
    void startPurge(uint32_t nowMs);

    PurgeConfig cfg_;
    bool        initialized_    = false;
    bool        active_         = false;
    uint32_t    lastPurgeStart_ = 0;
    uint32_t    purgeCount_     = 0;
};

}  // namespace chamber
