#include "sensors.h"

#include <cmath>
#include "config.h"

#if !SIMULATION_MODE
#include <Wire.h>
#endif

ChamberSensors::ChamberSensors()
#if !SIMULATION_MODE
    : sht31_(),
      oneWire_(PIN_DS18B20),
      ds18b20_(&oneWire_)
#endif
{}

void ChamberSensors::begin(uint32_t nowMs) {
    lastSampleMs_ = nowMs;

#if SIMULATION_MODE
    sht31Ready_ = true;
    ds18b20Ready_ = true;
    latest_ = simModel_.step(1.0f, false, false, false, nowMs);
#else
    Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);

    sht31Ready_ = sht31_.begin(I2C_ADDR_SHT31);
    if (sht31Ready_) {
        sht31_.heater(false);
    }

    ds18b20_.begin();
    ds18b20Ready_ = (ds18b20_.getDeviceCount() > 0);
    // CRITICAL: Non-blocking asynchronous conversion mode so loop() never stalls
    // for 750 ms waiting on 12-bit DS18B20 conversion.
    ds18b20_.setResolution(12);
    ds18b20_.setWaitForConversion(false);
    if (ds18b20Ready_) {
        ds18b20_.requestTemperatures();
        conversionActive_ = true;
    }
#endif
}

bool ChamberSensors::poll(uint32_t nowMs, bool coolerOn, bool purgeOn, bool pumpOn) {
    if (static_cast<uint32_t>(nowMs - lastSampleMs_) < SENSOR_READ_INTERVAL_MS) {
        return false;
    }
    const float dtSec = static_cast<float>(static_cast<uint32_t>(nowMs - lastSampleMs_)) / 1000.0f;
    lastSampleMs_ = nowMs;

#if SIMULATION_MODE
    latest_ = simModel_.step(dtSec, coolerOn, purgeOn, pumpOn, nowMs);
    return true;
#else
    (void)dtSec;
    (void)coolerOn;
    (void)purgeOn;
    (void)pumpOn;

    chamber::SensorReading nextReading;
    nextReading.timestampMs = nowMs;

    // 1. Read SHT31 chamber air temperature & relative humidity
    if (sht31Ready_) {
        const float t = sht31_.readTemperature();
        const float h = sht31_.readHumidity();
        if (!std::isnan(t) && !std::isnan(h) && h >= 0.0f && h <= 100.0f) {
            nextReading.airTempC = t;
            nextReading.rhPct = h;
            nextReading.airValid = true;
        }
    }

    // 2. Read completed async DS18B20 grain-bed core temperature and trigger next conversion
    if (ds18b20Ready_) {
        if (conversionActive_) {
            const float bedT = ds18b20_.getTempCByIndex(0);
            // DEVICE_DISCONNECTED_C (-127.0) and power-on reset value (85.0 on uninitialized) check
            if (bedT > SENSOR_MIN_VALID_TEMP_C && bedT < SENSOR_MAX_VALID_TEMP_C) {
                nextReading.bedTempC = bedT;
                nextReading.bedValid = true;
            }
        }
        ds18b20_.requestTemperatures();
        conversionActive_ = true;
    }

    latest_ = nextReading;
    return true;
#endif
}
