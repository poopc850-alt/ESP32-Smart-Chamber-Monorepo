import type { Language } from '../types/telemetry';

export interface TranslationBundle {
  appTitle: string;
  appSubtitle: string;
  competitionBadge: string;
  modeDemo: string;
  modeLive: string;
  modeCsv: string;
  demoButton: string;
  demoButtonSub: string;
  presetMalting: string;
  presetAmbient: string;
  sourcePanelTitle: string;
  espEndpointLabel: string;
  connectBtn: string;
  disconnectBtn: string;
  connecting: string;
  connectedLive: string;
  disconnected: string;
  connectionErrorPrefix: string;
  liveControlsTitle: string;
  togglePresetBtn: string;
  dose10mlBtn: string;
  manualPurgeBtn: string;
  cal10sBtn: string;
  estopBtn: string;
  resetSafetyBtn: string;
  csvDropTitle: string;
  csvDropHint: string;
  csvBrowseBtn: string;
  csvExportBtn: string;
  csvLoadedLabel: string;
  csvInvalidError: string;
  kpiAirTemp: string;
  kpiAirSensor: string;
  kpiBedTemp: string;
  kpiBedSensor: string;
  kpiHumidity: string;
  kpiHumidityRange: string;
  kpiActuators: string;
  inBand: string;
  outOfBand: string;
  deltaFromSetpoint: string;
  airBedGradient: string;
  sensorOk: string;
  sensorFault: string;
  optimalZone: string;
  monitoringZone: string;
  coolerLabel: string;
  purgeLabel: string;
  pumpLabel: string;
  safetyCutoffLabel: string;
  stateOn: string;
  stateOff: string;
  stateActive: string;
  stateIdle: string;
  stateDosing: string;
  stateAirPurge: string;
  stateCooldown: string;
  stateSafetyLock: string;
  safetyArmed: string;
  safetyTripped: string;
  nextPurgeIn: string;
  totalDosed: string;
  summaryTitle: string;
  statDuration: string;
  statAirMeanSd: string;
  statBedMeanSd: string;
  statBandStability: string;
  statCoolerDuty: string;
  statPurgeCycles: string;
  statTotalGa3: string;
  settledNote: string;
  windowLabel: string;
  windowAll: string;
  windowDay1: string;
  windowDay2: string;
  windowDay3: string;
  window6h: string;
  playbackScrubber: string;
  playbackAt: string;
  chartThermalTitle: string;
  chartThermalSub: string;
  chartHumidityTitle: string;
  chartHumiditySub: string;
  legendAirTemp: string;
  legendBedTemp: string;
  legendSetpointBand: string;
  legendSetpoint: string;
  legendPurgeSpike: string;
  legendGa3Dose: string;
  legendRh: string;
  legendCoolerOn: string;
  legendPurgeOn: string;
  axisHours: string;
  axisTempC: string;
  axisRhPct: string;
  tooltipHour: string;
  tooltipDose: string;
  calSectionTitle: string;
  calSectionSub: string;
  calProtocolNote: string;
  calTrialLabel: string;
  calDurationLabel: string;
  calTargetDoseLabel: string;
  calRefFlowLabel: string;
  calDensityLabel: string;
  calLoadSample: string;
  calClear: string;
  calMeanFlow: string;
  calStdDevCv: string;
  calPercentError: string;
  calMaxTrialErr: string;
  calDoseTime: string;
  calSafeTimeout: string;
  calGradePass: string;
  calGradeCheck: string;
  calTableTrial: string;
  calTableWeight: string;
  calTableVol: string;
  calTableRate: string;
  calTableDev: string;
  calSnippetTitle: string;
  calCopyBtn: string;
  calCopiedBtn: string;
  calEnterValid: string;
  eventsTitle: string;
  eventsSub: string;
  eventsColTime: string;
  eventsColType: string;
  eventsColAir: string;
  eventsColBed: string;
  eventsColRh: string;
  eventsColDetail: string;
  eventTypeDose: string;
  eventTypePurge: string;
  noEvents: string;
  footerNote: string;
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  en: {
    appTitle: 'ESP32 Smart Malting & Precision GA3 Dosing Chamber',
    appSubtitle: 'Closed-Loop Bioprocess Telemetry, MicroSD Playback & Gravimetric Calibration Bench',
    competitionBadge: 'YSC / OBEC Science Project',
    modeDemo: 'Demo 72h Run',
    modeLive: 'ESP32 Wi-Fi Live',
    modeCsv: 'MicroSD CSV Playback',
    demoButton: 'Demo Mode (72h Malting Run)',
    demoButtonSub: 'Simulated 5-min telemetry · 18.0 ± 0.5 °C · 24 CO2 purges · 3× 10 mL GA3',
    presetMalting: '18.0 °C Malting',
    presetAmbient: '25.0 °C Ambient Control',
    sourcePanelTitle: 'Telemetry Source & Booth Controls',
    espEndpointLabel: 'ESP32 Wi-Fi Endpoint',
    connectBtn: 'Connect Live',
    disconnectBtn: 'Disconnect',
    connecting: 'Connecting...',
    connectedLive: 'Streaming Live (2s poll)',
    disconnected: 'Offline',
    connectionErrorPrefix: 'Cannot reach ESP32:',
    liveControlsTitle: 'Live Actuator Commands',
    togglePresetBtn: 'Switch 18/25 °C',
    dose10mlBtn: 'Dose 10.0 mL GA3',
    manualPurgeBtn: 'CO2 Purge (120s)',
    cal10sBtn: '10s Cal Run',
    estopBtn: 'E-STOP Pump',
    resetSafetyBtn: 'Reset Lockout',
    csvDropTitle: 'MicroSD CSV Playback',
    csvDropHint: 'Drag & drop /malting_log.csv here, or click to browse',
    csvBrowseBtn: 'Browse CSV',
    csvExportBtn: 'Export CSV',
    csvLoadedLabel: 'Loaded file:',
    csvInvalidError: 'Invalid CSV format. Expected header: timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml',
    kpiAirTemp: 'Chamber Air Temp',
    kpiAirSensor: 'SHT31 (I2C 0x44)',
    kpiBedTemp: 'Grain-Bed Core Temp',
    kpiBedSensor: 'DS18B20 Waterproof (GPIO 4)',
    kpiHumidity: 'Relative Humidity',
    kpiHumidityRange: 'Germination optimum 85–95% RH',
    kpiActuators: 'Actuators & Safety',
    inBand: 'In ±0.5 °C Band',
    outOfBand: 'Outside Band',
    deltaFromSetpoint: 'vs Setpoint',
    airBedGradient: 'Bed − Air ΔT',
    sensorOk: 'Sensor OK',
    sensorFault: 'Sensor Fault',
    optimalZone: 'Optimal Germination',
    monitoringZone: 'Recovering / Venting',
    coolerLabel: '2× TEC1-12706 Cooler',
    purgeLabel: 'CO2 Air-Rest Purge',
    pumpLabel: 'GA3 Peristaltic Pump',
    safetyCutoffLabel: 'Pump Hard Cutoff (15s)',
    stateOn: 'ON',
    stateOff: 'OFF',
    stateActive: 'PURGING',
    stateIdle: 'IDLE',
    stateDosing: 'DOSING',
    stateAirPurge: 'AIR PURGE',
    stateCooldown: 'COOLDOWN',
    stateSafetyLock: 'LOCKED OUT',
    safetyArmed: 'ARMED',
    safetyTripped: 'TRIPPED',
    nextPurgeIn: 'Next purge',
    totalDosed: 'Total GA3',
    summaryTitle: 'Run Statistical Summary',
    statDuration: 'Duration',
    statAirMeanSd: 'Air Mean ± SD',
    statBedMeanSd: 'Bed Mean ± SD',
    statBandStability: '±0.5 °C Stability',
    statCoolerDuty: 'TEC Cooler Duty',
    statPurgeCycles: 'CO2 Purges',
    statTotalGa3: 'GA3 Dosed',
    settledNote: 'settled (>2h)',
    windowLabel: 'Time Window',
    windowAll: 'Full 72h',
    windowDay1: 'Day 1 (0–24h)',
    windowDay2: 'Day 2 (24–48h)',
    windowDay3: 'Day 3 (48–72h)',
    window6h: '6h Detail',
    playbackScrubber: 'Inspect Timestamp',
    playbackAt: 'Inspecting',
    chartThermalTitle: 'Thermal Stability & GA3 Dosing Timeline',
    chartThermalSub: 'SHT31 Air & DS18B20 Grain-Bed temperatures with ±0.5 °C hysteresis band, CO2 purge spikes, and 10.0 mL GA3 casting markers',
    chartHumidityTitle: 'Relative Humidity & Actuator Duty Profile',
    chartHumiditySub: 'Chamber % RH alongside periodic 120 s CO2 air-rest purges (every 3h) and Peltier cooling cycles',
    legendAirTemp: 'Air Temp (SHT31)',
    legendBedTemp: 'Grain Bed (DS18B20)',
    legendSetpointBand: '±0.5 °C Target Band',
    legendSetpoint: 'Setpoint',
    legendPurgeSpike: 'CO2 Purge (120s)',
    legendGa3Dose: 'GA3 Dose (10.0 mL)',
    legendRh: 'Relative Humidity (%)',
    legendCoolerOn: 'TEC Cooler ON',
    legendPurgeOn: 'CO2 Purge ON',
    axisHours: 'Elapsed Time (hours)',
    axisTempC: 'Temperature (°C)',
    axisRhPct: 'Humidity (% RH)',
    tooltipHour: 'Hour',
    tooltipDose: 'GA3 Casting Dose',
    calSectionTitle: 'Gravimetric Peristaltic Pump Calibration Calculator',
    calSectionSub: 'Enter 5 gravimetric water weights dispensed over 10.0 s to compute mean flow rate, % error, and firmware config constant',
    calProtocolNote: 'Protocol: Tare an empty beaker on a 0.01 g digital balance, run the 10.0 s calibration dispense 5 consecutive times, and enter each net water weight (g) below.',
    calTrialLabel: 'Trial',
    calDurationLabel: 'Dispense Time (s)',
    calTargetDoseLabel: 'Target GA3 Dose (mL)',
    calRefFlowLabel: 'Expected / Nominal Flow (mL/s)',
    calDensityLabel: 'Water Density (g/mL)',
    calLoadSample: 'Load Sample Data',
    calClear: 'Clear',
    calMeanFlow: 'Mean Flow Rate',
    calStdDevCv: 'Std. Dev (s) / CV%',
    calPercentError: '% Error vs Expected',
    calMaxTrialErr: 'Max Trial Deviation',
    calDoseTime: 'Exact Dose Runtime',
    calSafeTimeout: 'Recommended Safety Cutoff',
    calGradePass: 'Precision OK (≤ 2.0%)',
    calGradeCheck: 'Recheck Tubing / Voltage',
    calTableTrial: 'Trial',
    calTableWeight: 'Weight (g)',
    calTableVol: 'Volume (mL)',
    calTableRate: 'Flow (mL/s)',
    calTableDev: 'Deviation (%)',
    calSnippetTitle: 'Paste into firmware/include/config.h',
    calCopyBtn: 'Copy Constant',
    calCopiedBtn: 'Copied!',
    calEnterValid: 'Enter positive weights for all 5 trials and a valid dispense duration.',
    eventsTitle: 'Recorded Dosing & CO2 Purge Events',
    eventsSub: 'Auditable event timeline extracted from the active telemetry dataset',
    eventsColTime: 'Time (h)',
    eventsColType: 'Event',
    eventsColAir: 'Air (°C)',
    eventsColBed: 'Bed (°C)',
    eventsColRh: 'RH (%)',
    eventsColDetail: 'Details',
    eventTypeDose: 'GA3 Dosing',
    eventTypePurge: 'CO2 Air-Rest Purge',
    noEvents: 'No dosing or purge events recorded in this dataset.',
    footerNote: 'ESP32 Smart Malting & Precision GA3 Dosing Chamber · DOIT ESP-WROOM-32 · Non-Blocking Firmware + Lab Telemetry Suite',
  },
  th: {
    appTitle: 'ตู้ควบคุมการเพาะมอลต์อัจฉริยะและจ่ายสาร GA3 ความแม่นยำสูง (ESP32)',
    appSubtitle: 'ระบบติดตามข้อมูลบูธนิทรรศการแบบเรียลไทม์ อ่านไฟล์ CSV จาก MicroSD และคำนวณสอบเทียบปั๊มรีดท่อ',
    competitionBadge: 'โครงงานวิทยาศาสตร์ YSC / สพฐ. (OBEC)',
    modeDemo: 'โหมดสาธิต 72 ชม.',
    modeLive: 'เชื่อมต่อ ESP32 Wi-Fi',
    modeCsv: 'อ่านไฟล์ MicroSD CSV',
    demoButton: 'โหมดสาธิต (เพาะมอลต์ 72 ชม.)',
    demoButtonSub: 'ข้อมูลจำลองทุก 5 นาที · ควบคุม 18.0 ± 0.5 °C · ระบาย CO2 24 ครั้ง · พ่น GA3 3×10 mL',
    presetMalting: 'โหมดเพาะมอลต์ 18.0 °C',
    presetAmbient: 'ชุดควบคุมเปรียบเทียบ 25.0 °C',
    sourcePanelTitle: 'แหล่งข้อมูลและชุดควบคุมหน้าบูธ',
    espEndpointLabel: 'ที่อยู่ IP ของ ESP32 Wi-Fi',
    connectBtn: 'เชื่อมต่อสด',
    disconnectBtn: 'ตัดการเชื่อมต่อ',
    connecting: 'กำลังเชื่อมต่อ...',
    connectedLive: 'รับข้อมูลสด (อัปเดตทุก 2 วินาที)',
    disconnected: 'ไม่ได้เชื่อมต่อ',
    connectionErrorPrefix: 'ไม่สามารถเชื่อมต่อ ESP32 ได้:',
    liveControlsTitle: 'คำสั่งควบคุมอุปกรณ์แบบสด',
    togglePresetBtn: 'สลับ 18/25 °C',
    dose10mlBtn: 'จ่าย GA3 10.0 mL',
    manualPurgeBtn: 'ระบาย CO2 (120 วิ)',
    cal10sBtn: 'ทดสอบสอบเทียบ 10 วิ',
    estopBtn: 'หยุดปั๊มฉุกเฉิน',
    resetSafetyBtn: 'ปลดล็อกระบบนิรภัย',
    csvDropTitle: 'เล่นย้อนหลังไฟล์ MicroSD CSV',
    csvDropHint: 'ลากและวางไฟล์ /malting_log.csv ที่นี่ หรือคลิกเพื่อเลือกไฟล์',
    csvBrowseBtn: 'เลือกไฟล์ CSV',
    csvExportBtn: 'ส่งออก CSV',
    csvLoadedLabel: 'ไฟล์ที่โหลด:',
    csvInvalidError: 'รูปแบบไฟล์ CSV ไม่ถูกต้อง ต้องมีหัวคอลัมน์: timestamp_s,air_temp_c,bed_temp_c,rh_pct,cooler_on,purge_on,dose_event_ml',
    kpiAirTemp: 'อุณหภูมิอากาศในตู้',
    kpiAirSensor: 'เซนเซอร์ SHT31 (I2C 0x44)',
    kpiBedTemp: 'อุณหภูมิแกนกลางเมล็ดข้าว',
    kpiBedSensor: 'DS18B20 กันน้ำ (GPIO 4)',
    kpiHumidity: 'ความชื้นสัมพัทธ์',
    kpiHumidityRange: 'ช่วงเหมาะสมต่อการงอก 85–95% RH',
    kpiActuators: 'สถานะอุปกรณ์และความปลอดภัย',
    inBand: 'อยู่ในช่วง ±0.5 °C',
    outOfBand: 'นอกช่วงควบคุม',
    deltaFromSetpoint: 'เทียบค่าเป้าหมาย',
    airBedGradient: 'ผลต่างแกนเมล็ด − อากาศ',
    sensorOk: 'เซนเซอร์ปกติ',
    sensorFault: 'เซนเซอร์ขัดข้อง',
    optimalZone: 'เหมาะสมต่อการงอก',
    monitoringZone: 'กำลังฟื้นฟู / ระบายอากาศ',
    coolerLabel: 'ชุดทำความเย็น 2× TEC1-12706',
    purgeLabel: 'พัดลมระบายก๊าซ CO2',
    pumpLabel: 'ปั๊มรีดท่อจ่ายสาร GA3',
    safetyCutoffLabel: 'ตัดไฟปั๊มนิรภัยอัตโนมัติ (15 วิ)',
    stateOn: 'ทำงาน',
    stateOff: 'ปิด',
    stateActive: 'กำลังระบาย CO2',
    stateIdle: 'พร้อมทำงาน',
    stateDosing: 'กำลังจ่าย GA3',
    stateAirPurge: 'ไล่อากาศหลังจ่าย',
    stateCooldown: 'พักคอย',
    stateSafetyLock: 'ล็อกนิรภัย',
    safetyArmed: 'พร้อมป้องกัน',
    safetyTripped: 'ตัดการทำงานแล้ว',
    nextPurgeIn: 'ระบายครั้งถัดไป',
    totalDosed: 'ปริมาณ GA3 สะสม',
    summaryTitle: 'สรุปค่าสถิติการทดลอง',
    statDuration: 'ระยะเวลารวม',
    statAirMeanSd: 'อุณหภูมิอากาศเฉลี่ย ± SD',
    statBedMeanSd: 'อุณหภูมิแกนเมล็ดเฉลี่ย ± SD',
    statBandStability: 'เสถียรภาพ ±0.5 °C',
    statCoolerDuty: 'สัดส่วนทำงาน TEC',
    statPurgeCycles: 'จำนวนรอบระบาย CO2',
    statTotalGa3: 'ปริมาณ GA3 รวม',
    settledNote: 'ช่วงคงตัว (>2 ชม.)',
    windowLabel: 'ช่วงเวลาแสดงผล',
    windowAll: 'ทั้งหมด 72 ชม.',
    windowDay1: 'วันที่ 1 (0–24 ชม.)',
    windowDay2: 'วันที่ 2 (24–48 ชม.)',
    windowDay3: 'วันที่ 3 (48–72 ชม.)',
    window6h: 'ซูมละเอียด 6 ชม.',
    playbackScrubber: 'เลื่อนดูค่า ณ เวลาที่ต้องการ',
    playbackAt: 'กำลังตรวจสอบเวลา',
    chartThermalTitle: 'กราฟเสถียรภาพอุณหภูมิและจังหวะการจ่ายสาร GA3',
    chartThermalSub: 'แสดงอุณหภูมิอากาศ (SHT31) และแกนกลางเมล็ด (DS18B20) พร้อมแถบเป้าหมาย ±0.5 °C ช่วงระบาย CO2 และจุดจ่าย GA3 10.0 mL',
    chartHumidityTitle: 'กราฟความชื้นสัมพัทธ์และสถานะการทำงานของระบบ',
    chartHumiditySub: 'ติดตามความชื้นสัมพัทธ์ (% RH) คู่กับรอบระบายอากาศ CO2 ทุก 3 ชั่วโมง (120 วินาที) และการทำงานของเพลเทียร์',
    legendAirTemp: 'อุณหภูมิอากาศ (SHT31)',
    legendBedTemp: 'อุณหภูมิแกนเมล็ด (DS18B20)',
    legendSetpointBand: 'แถบควบคุม ±0.5 °C',
    legendSetpoint: 'ค่าเป้าหมาย',
    legendPurgeSpike: 'ระบาย CO2 (120 วิ)',
    legendGa3Dose: 'จ่ายสาร GA3 (10.0 mL)',
    legendRh: 'ความชื้นสัมพัทธ์ (% RH)',
    legendCoolerOn: 'ทำความเย็น TEC ทำงาน',
    legendPurgeOn: 'พัดลมระบาย CO2 ทำงาน',
    axisHours: 'เวลาที่ผ่านไป (ชั่วโมง)',
    axisTempC: 'อุณหภูมิ (°C)',
    axisRhPct: 'ความชื้นสัมพัทธ์ (% RH)',
    tooltipHour: 'ชั่วโมงที่',
    tooltipDose: 'การจ่ายสาร GA3',
    calSectionTitle: 'เครื่องคำนวณสอบเทียบปั๊มรีดท่อด้วยวิธีชั่งน้ำหนัก (Gravimetric Calibration)',
    calSectionSub: 'กรอกน้ำหนักน้ำจากการทดลองจ่าย 10.0 วินาที จำนวน 5 ซ้ำ เพื่อคำนวณอัตราไหลเฉลี่ย ค่าความคลาดเคลื่อน (% Error) และค่าคงที่สำหรับ config.h',
    calProtocolNote: 'ขั้นตอน: หักน้ำหนักบีกเกอร์เปล่า (Tare) บนเครื่องชั่งละเอียด 0.01 g สั่งปั๊มทำงาน 10.0 วินาที ซ้ำ 5 ครั้ง แล้วกรอกน้ำหนักน้ำสุทธิ (กรัม) ด้านล่าง',
    calTrialLabel: 'ซ้ำที่',
    calDurationLabel: 'เวลาจ่ายทดสอบ (วินาที)',
    calTargetDoseLabel: 'ปริมาตรเป้าหมาย GA3 (mL)',
    calRefFlowLabel: 'อัตราไหลอ้างอิง/เป้าหมาย (mL/s)',
    calDensityLabel: 'ความหนาแน่นน้ำ (g/mL)',
    calLoadSample: 'โหลดค่าตัวอย่าง',
    calClear: 'ล้างค่า',
    calMeanFlow: 'อัตราไหลเฉลี่ย',
    calStdDevCv: 'ส่วนเบี่ยงเบนมาตรฐาน (s) / CV%',
    calPercentError: 'ร้อยละความคลาดเคลื่อน (% Error)',
    calMaxTrialErr: 'ค่าเบี่ยงเบนสูงสุดรายซ้ำ',
    calDoseTime: 'เวลาจ่ายที่แม่นยำ',
    calSafeTimeout: 'เวลาตัดนิรภัยที่แนะนำ',
    calGradePass: 'ความแม่นยำผ่านเกณฑ์ (≤ 2.0%)',
    calGradeCheck: 'ควรตรวจสอบสายยาง/แรงดันไฟ',
    calTableTrial: 'ซ้ำที่',
    calTableWeight: 'น้ำหนัก (g)',
    calTableVol: 'ปริมาตร (mL)',
    calTableRate: 'อัตราไหล (mL/s)',
    calTableDev: 'ความเบี่ยงเบน (%)',
    calSnippetTitle: 'คัดลอกไปวางในไฟล์ firmware/include/config.h',
    calCopyBtn: 'คัดลอกค่าคงที่',
    calCopiedBtn: 'คัดลอกแล้ว!',
    calEnterValid: 'กรุณากรอกน้ำหนักที่เป็นค่าบวกครบทั้ง 5 ซ้ำ และระบุระยะเวลาจ่ายที่ถูกต้อง',
    eventsTitle: 'บันทึกเหตุการณ์การจ่ายสาร GA3 และการระบายก๊าซ CO2',
    eventsSub: 'ตารางตรวจสอบเวลาและสภาพแวดล้อมของทุกเหตุการณ์สำคัญในชุดข้อมูล',
    eventsColTime: 'เวลา (ชม.)',
    eventsColType: 'เหตุการณ์',
    eventsColAir: 'อากาศ (°C)',
    eventsColBed: 'แกนเมล็ด (°C)',
    eventsColRh: 'ความชื้น (%)',
    eventsColDetail: 'รายละเอียด',
    eventTypeDose: 'จ่ายสาร GA3',
    eventTypePurge: 'ระบายอากาศ CO2',
    noEvents: 'ไม่พบเหตุการณ์การจ่ายสารหรือระบายอากาศในชุดข้อมูลนี้',
    footerNote: 'ตู้ควบคุมการเพาะมอลต์อัจฉริยะและจ่ายสาร GA3 ความแม่นยำสูง · DOIT ESP-WROOM-32 · ระบบเฟิร์มแวร์ Non-Blocking และแดชบอร์ดห้องปฏิบัติการ',
  },
};
