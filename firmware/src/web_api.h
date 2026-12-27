#pragma once

#include <stdint.h>
#include <WebServer.h>
#include "chamber_types.h"
#include "sd_logger.h"

struct ChamberApiCallbacks {
    chamber::ChamberStatus (*getStatus)()               = nullptr;
    void (*setPreset)(chamber::ThermalPreset preset)    = nullptr;
    void (*togglePreset)()                              = nullptr;
    bool (*triggerDose)(float volumeMl)                 = nullptr;
    bool (*triggerPurge)()                              = nullptr;
    bool (*triggerCalibrationRun)()                     = nullptr;
    void (*emergencyStop)()                             = nullptr;
    void (*resetSafety)()                               = nullptr;
};

class ChamberWebApi {
public:
    ChamberWebApi(uint16_t port, const SdTelemetryLogger& logger, const ChamberApiCallbacks& callbacks);

    // Starts STA connection (if configured) or standalone SoftAP immediately (non-blocking)
    void begin(uint32_t nowMs);

    // Non-blocking tick: monitors STA connect timeout -> AP fallback, and services HTTP clients
    void update(uint32_t nowMs);

    const char* ipAddress() const { return ipBuf_; }
    bool isApMode() const { return apMode_; }

private:
    enum class WifiState : uint8_t {
        CONNECTING_STA = 0,
        STA_CONNECTED  = 1,
        AP_ACTIVE      = 2
    };

    void startSoftAp();
    void registerRoutes();
    void sendCorsHeaders();
    void handleOptions();
    void handleRoot();
    void handleStatus();
    void handleLogsCsv();
    void handlePreset();
    void handleDose();
    void handlePurge();
    void handleCalibrateRun();
    void handleEmergencyStop();
    void handleResetSafety();

    WebServer                server_;
    const SdTelemetryLogger& logger_;
    ChamberApiCallbacks      cb_;
    WifiState                wifiState_      = WifiState::AP_ACTIVE;
    uint32_t                 staStartMs_     = 0;
    bool                     apMode_         = true;
    bool                     serverStarted_  = false;
    char                     ipBuf_[24]      = "0.0.0.0";
};
