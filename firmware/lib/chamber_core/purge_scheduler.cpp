#include "purge_scheduler.h"

namespace chamber {

PurgeScheduler::PurgeScheduler(const PurgeConfig& cfg) : cfg_(cfg) {}

void PurgeScheduler::begin(uint32_t nowMs) {
    initialized_ = true;
    active_ = false;
    lastPurgeStart_ = nowMs;
}

void PurgeScheduler::startPurge(uint32_t nowMs) {
    active_ = true;
    lastPurgeStart_ = nowMs;
    ++purgeCount_;
}

bool PurgeScheduler::triggerManual(uint32_t nowMs) {
    if (!initialized_) {
        begin(nowMs);
    }
    if (active_) {
        return false;
    }
    startPurge(nowMs);
    return true;
}

void PurgeScheduler::update(uint32_t nowMs) {
    if (!initialized_) {
        begin(nowMs);
    }

    const uint32_t elapsed = static_cast<uint32_t>(nowMs - lastPurgeStart_);

    if (active_) {
        if (elapsed >= cfg_.durationMs) {
            active_ = false;
        }
    } else {
        if (cfg_.intervalMs > 0 && elapsed >= cfg_.intervalMs) {
            startPurge(nowMs);
        }
    }
}

uint32_t PurgeScheduler::remainingPurgeMs(uint32_t nowMs) const {
    if (!active_) {
        return 0;
    }
    const uint32_t elapsed = static_cast<uint32_t>(nowMs - lastPurgeStart_);
    return (elapsed >= cfg_.durationMs) ? 0 : (cfg_.durationMs - elapsed);
}

uint32_t PurgeScheduler::msUntilNextPurge(uint32_t nowMs) const {
    if (!initialized_ || active_ || cfg_.intervalMs == 0) {
        return 0;
    }
    const uint32_t elapsed = static_cast<uint32_t>(nowMs - lastPurgeStart_);
    return (elapsed >= cfg_.intervalMs) ? 0 : (cfg_.intervalMs - elapsed);
}

}  // namespace chamber
