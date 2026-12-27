#include "sd_logger.h"

#include <Arduino.h>
#include <SD.h>
#include <SPI.h>

bool SdTelemetryLogger::begin() {
#if SIMULATION_MODE
    sdReady_ = false;
    return false;
#else
    SPI.begin(PIN_SD_SCK, PIN_SD_MISO, PIN_SD_MOSI, PIN_SD_CS);
    if (!SD.begin(PIN_SD_CS)) {
        sdReady_ = false;
        return false;
    }
    sdReady_ = ensureHeader();
    return sdReady_;
#endif
}

bool SdTelemetryLogger::ensureHeader() {
    if (SD.exists(SD_LOG_FILENAME)) {
        File existing = SD.open(SD_LOG_FILENAME, FILE_READ);
        const bool nonEmpty = existing && existing.size() > 0;
        if (existing) {
            existing.close();
        }
        if (nonEmpty) {
            return true;
        }
    }

    File f = SD.open(SD_LOG_FILENAME, FILE_WRITE);
    if (!f) {
        return false;
    }
    f.println(chamber::TELEMETRY_CSV_HEADER);
    f.flush();
    f.close();
    return true;
}

bool SdTelemetryLogger::logRow(const chamber::TelemetryRow& row) {
    ring_.push(row);
    ++loggedCount_;

    if (!sdReady_) {
        return false;
    }

    char csvLine[96];
    chamber::formatCsvRow(row, csvLine, sizeof(csvLine));

    File f = SD.open(SD_LOG_FILENAME, FILE_APPEND);
    if (!f) {
        sdReady_ = false;
        return false;
    }
    f.println(csvLine);
    f.flush();
    f.close();
    return true;
}
