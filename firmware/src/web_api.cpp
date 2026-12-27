#include "web_api.h"

#include <Arduino.h>
#include <SD.h>
#include <WiFi.h>
#include <cstdio>
#include <cstring>
#include "config.h"
#include "telemetry_formatter.h"

ChamberWebApi::ChamberWebApi(uint16_t port,
                             const SdTelemetryLogger& logger,
                             const ChamberApiCallbacks& callbacks)
    : server_(port), logger_(logger), cb_(callbacks) {}

void ChamberWebApi::begin(uint32_t nowMs) {
    registerRoutes();

    if (std::strlen(WIFI_STA_SSID) > 0) {
        WiFi.mode(WIFI_STA);
        WiFi.begin(WIFI_STA_SSID, WIFI_STA_PASSWORD);
        wifiState_ = WifiState::CONNECTING_STA;
        staStartMs_ = nowMs;
        apMode_ = false;
        std::snprintf(ipBuf_, sizeof(ipBuf_), "Connecting...");
    } else {
        startSoftAp();
    }
}

void ChamberWebApi::startSoftAp() {
    WiFi.disconnect(true);
    WiFi.mode(WIFI_AP);
    WiFi.softAP(WIFI_AP_SSID, WIFI_AP_PASSWORD);
    const IPAddress ip = WiFi.softAPIP();
    std::snprintf(ipBuf_, sizeof(ipBuf_), "%u.%u.%u.%u", ip[0], ip[1], ip[2], ip[3]);
    wifiState_ = WifiState::AP_ACTIVE;
    apMode_ = true;

    if (!serverStarted_) {
        server_.begin();
        serverStarted_ = true;
    }
}

void ChamberWebApi::update(uint32_t nowMs) {
    if (wifiState_ == WifiState::CONNECTING_STA) {
        if (WiFi.status() == WL_CONNECTED) {
            const IPAddress ip = WiFi.localIP();
            std::snprintf(ipBuf_, sizeof(ipBuf_), "%u.%u.%u.%u", ip[0], ip[1], ip[2], ip[3]);
            wifiState_ = WifiState::STA_CONNECTED;
            apMode_ = false;
            if (!serverStarted_) {
                server_.begin();
                serverStarted_ = true;
            }
        } else if (static_cast<uint32_t>(nowMs - staStartMs_) >= WIFI_STA_CONNECT_TIMEOUT_MS) {
            startSoftAp();
        }
    }

    if (serverStarted_) {
        server_.handleClient();
    }
}

void ChamberWebApi::sendCorsHeaders() {
    server_.sendHeader("Access-Control-Allow-Origin", "*");
    server_.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server_.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server_.sendHeader("Cache-Control", "no-store");
}

void ChamberWebApi::handleOptions() {
    sendCorsHeaders();
    server_.send(204, "text/plain", "");
}

void ChamberWebApi::registerRoutes() {
    server_.on("/", HTTP_GET, [this]() { handleRoot(); });
    server_.on("/api/status", HTTP_GET, [this]() { handleStatus(); });
    server_.on("/api/status", HTTP_OPTIONS, [this]() { handleOptions(); });
    server_.on("/api/logs.csv", HTTP_GET, [this]() { handleLogsCsv(); });
    server_.on("/api/logs.csv", HTTP_OPTIONS, [this]() { handleOptions(); });

    server_.on("/api/preset", HTTP_POST, [this]() { handlePreset(); });
    server_.on("/api/preset", HTTP_OPTIONS, [this]() { handleOptions(); });
    server_.on("/api/dose", HTTP_POST, [this]() { handleDose(); });
    server_.on("/api/dose", HTTP_OPTIONS, [this]() { handleOptions(); });
    server_.on("/api/purge", HTTP_POST, [this]() { handlePurge(); });
    server_.on("/api/purge", HTTP_OPTIONS, [this]() { handleOptions(); });
    server_.on("/api/calibrate-run", HTTP_POST, [this]() { handleCalibrateRun(); });
    server_.on("/api/calibrate-run", HTTP_OPTIONS, [this]() { handleOptions(); });
    server_.on("/api/emergency-stop", HTTP_POST, [this]() { handleEmergencyStop(); });
    server_.on("/api/emergency-stop", HTTP_OPTIONS, [this]() { handleOptions(); });
    server_.on("/api/reset-safety", HTTP_POST, [this]() { handleResetSafety(); });
    server_.on("/api/reset-safety", HTTP_OPTIONS, [this]() { handleOptions(); });

    server_.onNotFound([this]() {
        if (server_.method() == HTTP_OPTIONS) {
            handleOptions();
            return;
        }
        sendCorsHeaders();
        server_.send(404, "application/json", "{\"error\":\"not_found\"}");
    });
}

void ChamberWebApi::handleRoot() {
    sendCorsHeaders();
    server_.send(
        200,
        "text/html",
        "<!doctype html><html><head><meta charset='utf-8'><title>ESP32 Smart Malting Chamber</title></head>"
        "<body style='font-family:sans-serif;max-width:560px;margin:2rem auto;line-height:1.5'>"
        "<h1>ESP32 Smart Malting &amp; GA3 Dosing Chamber</h1>"
        "<p>Local telemetry API endpoints:</p>"
        "<ul>"
        "<li><a href='/api/status'>GET /api/status</a> (Live JSON telemetry)</li>"
        "<li><a href='/api/logs.csv'>GET /api/logs.csv</a> (MicroSD / RAM CSV log)</li>"
        "</ul></body></html>"
    );
}

void ChamberWebApi::handleStatus() {
    sendCorsHeaders();
    if (!cb_.getStatus) {
        server_.send(500, "application/json", "{\"error\":\"status_unavailable\"}");
        return;
    }
    char jsonBuf[768];
    const chamber::ChamberStatus status = cb_.getStatus();
    chamber::formatStatusJson(status, jsonBuf, sizeof(jsonBuf));
    server_.send(200, "application/json", jsonBuf);
}

void ChamberWebApi::handleLogsCsv() {
    sendCorsHeaders();

#if !SIMULATION_MODE
    if (logger_.isSdReady() && SD.exists(SD_LOG_FILENAME)) {
        File f = SD.open(SD_LOG_FILENAME, FILE_READ);
        if (f) {
            server_.streamFile(f, "text/csv");
            f.close();
            return;
        }
    }
#endif

    // Fallback: stream CSV from in-RAM ring buffer using chunked response
    server_.setContentLength(CONTENT_LENGTH_UNKNOWN);
    server_.send(200, "text/csv", "");
    server_.sendContent(chamber::TELEMETRY_CSV_HEADER);
    server_.sendContent("\n");

    const auto& ring = logger_.ringBuffer();
    char rowBuf[104];
    for (size_t i = 0; i < ring.size(); ++i) {
        chamber::formatCsvRow(ring.at(i), rowBuf, sizeof(rowBuf));
        server_.sendContent(rowBuf);
        server_.sendContent("\n");
    }
    server_.sendContent("");
}

void ChamberWebApi::handlePreset() {
    sendCorsHeaders();
    if (server_.hasArg("target") && cb_.setPreset) {
        const String target = server_.arg("target");
        if (target == "18" || target == "malting_18c") {
            cb_.setPreset(chamber::ThermalPreset::MALTING_18C);
        } else if (target == "25" || target == "ambient_25c") {
            cb_.setPreset(chamber::ThermalPreset::AMBIENT_25C);
        } else {
            server_.send(400, "application/json", "{\"ok\":false,\"error\":\"invalid_preset\"}");
            return;
        }
    } else if (cb_.togglePreset) {
        cb_.togglePreset();
    }
    handleStatus();
}

void ChamberWebApi::handleDose() {
    sendCorsHeaders();
    float volumeMl = DEFAULT_DOSE_VOLUME_ML;
    if (server_.hasArg("ml")) {
        volumeMl = server_.arg("ml").toFloat();
    }
    const bool started = cb_.triggerDose ? cb_.triggerDose(volumeMl) : false;
    server_.send(started ? 200 : 409, "application/json",
                 started ? "{\"ok\":true,\"action\":\"dose_started\"}"
                         : "{\"ok\":false,\"error\":\"dose_rejected_or_busy\"}");
}

void ChamberWebApi::handlePurge() {
    sendCorsHeaders();
    const bool started = cb_.triggerPurge ? cb_.triggerPurge() : false;
    server_.send(started ? 200 : 409, "application/json",
                 started ? "{\"ok\":true,\"action\":\"purge_started\"}"
                         : "{\"ok\":false,\"error\":\"purge_already_active\"}");
}

void ChamberWebApi::handleCalibrateRun() {
    sendCorsHeaders();
    const bool started = cb_.triggerCalibrationRun ? cb_.triggerCalibrationRun() : false;
    server_.send(started ? 200 : 409, "application/json",
                 started ? "{\"ok\":true,\"action\":\"calibration_10s_started\"}"
                         : "{\"ok\":false,\"error\":\"pump_busy_or_locked\"}");
}

void ChamberWebApi::handleEmergencyStop() {
    sendCorsHeaders();
    if (cb_.emergencyStop) {
        cb_.emergencyStop();
    }
    server_.send(200, "application/json", "{\"ok\":true,\"action\":\"emergency_stop\"}");
}

void ChamberWebApi::handleResetSafety() {
    sendCorsHeaders();
    if (cb_.resetSafety) {
        cb_.resetSafety();
    }
    server_.send(200, "application/json", "{\"ok\":true,\"action\":\"safety_reset\"}");
}
