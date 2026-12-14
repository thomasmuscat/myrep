/*
 * MyRep Tracker — firmware de référence (protocole BLE v2 : mesures brutes)
 * ----------------------------------------------------------------------------
 * Cible        : ESP32 / ESP32-C3 (Arduino core 3.x) + UN accéléromètre 3 axes (I2C).
 * Bibliothèque : NimBLE-Arduino (h2zero) version 2.x (gestionnaire de bibliothèques Arduino).
 *
 * Le boîtier est volontairement SIMPLE : il lit l'accéléromètre 100 fois par seconde et envoie
 * les mesures brutes à l'application, par paquets de 10. Toute l'intelligence (comptage des
 * répétitions, demi-reps, amplitude, vitesse, mouvements parasites) est dans l'application
 * (components/device/repDetector.ts) : on l'améliore sans jamais reflasher le boîtier.
 *
 * Format des paquets : voir docs/protocole-ble.md et components/device/protocol.ts.
 *
 * ÉTAPE UNIQUE À FAIRE : choisir ton capteur ci-dessous (une seule ligne #define à garder).
 * Non encore validé sur le boîtier réel.
 */

// ============================================================================
// 1. TON ACCÉLÉROMÈTRE — garde UNE seule de ces trois lignes
// ============================================================================
#define SENSOR_ADXL345      // ADXL345 (adresse I2C 0x53)
// #define SENSOR_MPU6050   // MPU-6050 / MPU-6500 (0x68), seul l'accéléromètre est utilisé
// #define SENSOR_LIS3DH    // LIS3DH (0x18)

#include <Arduino.h>
#include <Wire.h>
#include <NimBLEDevice.h>

// ============================================================================
// PROTOCOLE (identique à components/device/protocol.ts)
// ============================================================================
#define PROTOCOL_VERSION 2
#define FIRMWARE_REVISION "2.0.0"

static const char *SERVICE_UUID = "6d797265-7000-4000-8000-000000000001";
static const char *CONTROL_UUID = "6d797265-7000-4000-8000-000000000003";
static const char *STATUS_UUID  = "6d797265-7000-4000-8000-000000000004";
static const char *ACCEL_UUID   = "6d797265-7000-4000-8000-000000000005";

enum Opcode : uint8_t { OP_START_SET = 0x01, OP_END_SET = 0x02, OP_CALIBRATE = 0x03, OP_IDENTIFY = 0x04, OP_SLEEP = 0x05 };
enum State : uint8_t { STATE_IDLE = 0, STATE_SET_ACTIVE = 1 };

// ============================================================================
// RÉGLAGES
// ============================================================================
#define PIN_LED             8       // LED d'état (GPIO8 sur ESP32-C3 SuperMini)
#define SAMPLE_PERIOD_MS    10      // 100 mesures par seconde
#define SAMPLES_PER_PACKET  10      // 1 paquet (70 octets) toutes les 100 ms
#define IDLE_SLEEP_MS       (5UL * 60UL * 1000UL)

// ============================================================================
// ACCÉLÉROMÈTRE (registres, sans bibliothèque externe) — renvoie des milli-g
// ============================================================================
static void writeReg(uint8_t addr, uint8_t reg, uint8_t value) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

static bool readRegs(uint8_t addr, uint8_t reg, uint8_t *out, uint8_t len) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(addr, len) != len) return false;
  for (uint8_t i = 0; i < len; i++) out[i] = Wire.read();
  return true;
}

#if defined(SENSOR_ADXL345)
static const uint8_t ACC_ADDR = 0x53;
static void accelInit() {
  writeReg(ACC_ADDR, 0x2C, 0x0A);   // BW_RATE : 100 Hz
  writeReg(ACC_ADDR, 0x31, 0x0B);   // DATA_FORMAT : pleine résolution, ±16 g (3,9 mg/LSB)
  writeReg(ACC_ADDR, 0x2D, 0x08);   // POWER_CTL : mesure
}
static bool accelRead(int16_t mg[3]) {
  uint8_t b[6];
  if (!readRegs(ACC_ADDR, 0x32, b, 6)) return false;
  for (int i = 0; i < 3; i++) {
    int16_t raw = (int16_t)(b[2 * i] | (b[2 * i + 1] << 8));
    mg[i] = (int16_t)(raw * 3.9f);
  }
  return true;
}
#elif defined(SENSOR_MPU6050)
static const uint8_t ACC_ADDR = 0x68;
static void accelInit() {
  writeReg(ACC_ADDR, 0x6B, 0x00);   // réveil
  writeReg(ACC_ADDR, 0x1A, 0x03);   // filtre numérique ~44 Hz
  writeReg(ACC_ADDR, 0x1C, 0x10);   // ±8 g (4096 LSB/g)
}
static bool accelRead(int16_t mg[3]) {
  uint8_t b[6];
  if (!readRegs(ACC_ADDR, 0x3B, b, 6)) return false;
  for (int i = 0; i < 3; i++) {
    int16_t raw = (int16_t)((b[2 * i] << 8) | b[2 * i + 1]);
    mg[i] = (int16_t)(raw * 1000L / 4096);
  }
  return true;
}
#elif defined(SENSOR_LIS3DH)
static const uint8_t ACC_ADDR = 0x18;
static void accelInit() {
  writeReg(ACC_ADDR, 0x20, 0x57);   // CTRL_REG1 : 100 Hz, 3 axes
  writeReg(ACC_ADDR, 0x23, 0x28);   // CTRL_REG4 : ±8 g, haute résolution (4 mg/LSB)
}
static bool accelRead(int16_t mg[3]) {
  uint8_t b[6];
  if (!readRegs(ACC_ADDR, 0x28 | 0x80, b, 6)) return false;  // lecture multi-octets
  for (int i = 0; i < 3; i++) {
    int16_t raw = (int16_t)(b[2 * i] | (b[2 * i + 1] << 8)) >> 4;
    mg[i] = raw * 4;
  }
  return true;
}
#else
#error "Choisis ton accéléromètre en haut du fichier (SENSOR_ADXL345, SENSOR_MPU6050 ou SENSOR_LIS3DH)."
#endif

// ============================================================================
// BLUETOOTH
// ============================================================================
static NimBLECharacteristic *accelChar = nullptr;
static NimBLECharacteristic *statusChar = nullptr;
static NimBLECharacteristic *batteryChar = nullptr;
static volatile bool clientConnected = false;
static volatile State state = STATE_IDLE;
static uint32_t identifyUntil = 0;
static uint32_t lastActivity = 0;

static uint8_t batteryPercent() {
  return 100; // à remplacer par la mesure de la pile (pont diviseur sur une entrée ADC)
}

static void publishStatus() {
  uint8_t status[4] = {PROTOCOL_VERSION, batteryPercent(), (uint8_t)state, 0};
  statusChar->setValue(status, sizeof(status));
  if (clientConnected) statusChar->notify();
  uint8_t level = batteryPercent();
  batteryChar->setValue(&level, 1);
}

class ServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *server, NimBLEConnInfo &info) override {
    clientConnected = true;
    lastActivity = millis();
    // Intervalle de connexion court : 10 paquets par seconde passent sans retard.
    server->updateConnParams(info.getConnHandle(), 12, 24, 0, 200);
  }
  void onDisconnect(NimBLEServer *, NimBLEConnInfo &, int) override {
    clientConnected = false;
    state = STATE_IDLE;
    NimBLEDevice::startAdvertising();
  }
};

class ControlCallbacks : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *c, NimBLEConnInfo &) override {
    std::string value = c->getValue();
    if (value.empty()) return;
    lastActivity = millis();
    switch ((uint8_t)value[0]) {
      case OP_START_SET: state = STATE_SET_ACTIVE; break;
      case OP_END_SET:   state = STATE_IDLE; break;
      case OP_IDENTIFY:  identifyUntil = millis() + 3000; break;
      case OP_SLEEP:     esp_deep_sleep_start(); break;
      default: break;    // OP_CALIBRATE : géré par l'application
    }
    publishStatus();
  }
};

// ============================================================================
// ENVOI DES MESURES
// ============================================================================
static uint8_t packet[10 + SAMPLES_PER_PACKET * 6];
static uint8_t packetCount = 0;
static uint16_t sequence = 0;
static uint32_t packetStartMs = 0;

static void addSample(const int16_t mg[3], uint32_t now) {
  if (packetCount == 0) packetStartMs = now;
  uint8_t *p = packet + 10 + packetCount * 6;
  for (int i = 0; i < 3; i++) {
    p[2 * i] = mg[i] & 0xFF;
    p[2 * i + 1] = (mg[i] >> 8) & 0xFF;
  }
  if (++packetCount < SAMPLES_PER_PACKET) return;

  packet[0] = PROTOCOL_VERSION;
  packet[1] = 0x02;                          // type : mesures brutes
  packet[2] = sequence & 0xFF;
  packet[3] = sequence >> 8;
  packet[4] = packetStartMs & 0xFF;
  packet[5] = (packetStartMs >> 8) & 0xFF;
  packet[6] = (packetStartMs >> 16) & 0xFF;
  packet[7] = (packetStartMs >> 24) & 0xFF;
  packet[8] = SAMPLES_PER_PACKET;
  packet[9] = SAMPLE_PERIOD_MS;
  accelChar->setValue(packet, sizeof(packet));
  accelChar->notify();
  sequence++;
  packetCount = 0;
}

// ============================================================================
void setup() {
  pinMode(PIN_LED, OUTPUT);
  Wire.begin();
  Wire.setClock(400000);
  accelInit();

  NimBLEDevice::init("");
  String mac = NimBLEDevice::getAddress().toString().c_str();
  mac.replace(":", "");
  String name = "MyRep-" + mac.substring(mac.length() - 4);
  name.toUpperCase();
  NimBLEDevice::setDeviceName(name.c_str());
  NimBLEDevice::setMTU(185);

  NimBLEServer *server = NimBLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  NimBLEService *service = server->createService(SERVICE_UUID);
  accelChar = service->createCharacteristic(ACCEL_UUID, NIMBLE_PROPERTY::NOTIFY);
  service->createCharacteristic(CONTROL_UUID, NIMBLE_PROPERTY::WRITE)->setCallbacks(new ControlCallbacks());
  statusChar = service->createCharacteristic(STATUS_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  service->start();

  NimBLEService *batteryService = server->createService("180F");
  batteryChar = batteryService->createCharacteristic("2A19", NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  batteryService->start();

  NimBLEService *infoService = server->createService("180A");
  infoService->createCharacteristic("2A26", NIMBLE_PROPERTY::READ)->setValue(FIRMWARE_REVISION);
  infoService->start();

  publishStatus();

  // Annonce : l'UUID du service (128 bits) prend presque toute la place (31 octets max) ;
  // le nom « MyRep-XXXX » est donc envoyé dans la réponse au scan.
  NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
  NimBLEAdvertisementData advData;
  advData.setFlags(BLE_HS_ADV_F_DISC_GEN | BLE_HS_ADV_F_BREDR_UNSUP);
  advData.addServiceUUID(NimBLEUUID(SERVICE_UUID));
  adv->setAdvertisementData(advData);
  NimBLEAdvertisementData scanData;
  scanData.setName(name.c_str());
  adv->setScanResponseData(scanData);
  adv->start();

  lastActivity = millis();
}

void loop() {
  static uint32_t nextSample = 0;
  static uint32_t lastStatus = 0;
  uint32_t now = millis();

  // Mesures envoyées tant qu'un téléphone est connecté (l'application décide quoi en faire).
  if (clientConnected && (int32_t)(now - nextSample) >= 0) {
    nextSample += SAMPLE_PERIOD_MS;
    if ((int32_t)(now - nextSample) > 50) nextSample = now + SAMPLE_PERIOD_MS; // rattrapage après une pause
    int16_t mg[3];
    if (accelRead(mg)) addSample(mg, now);
  }
  if (!clientConnected) {
    nextSample = now;
    packetCount = 0;
  }

  // LED : clignotement rapide pour « Identifier », bref flash toutes les 2 s sinon.
  bool led = identifyUntil > now ? ((now / 120) % 2) : ((now % 2000) < 30);
  digitalWrite(PIN_LED, led);

  if (now - lastStatus > 30000) {
    lastStatus = now;
    publishStatus();
  }

  // Veille profonde après 5 minutes sans téléphone connecté.
  if (!clientConnected && now - lastActivity > IDLE_SLEEP_MS) {
    esp_deep_sleep_start();
  }
}
