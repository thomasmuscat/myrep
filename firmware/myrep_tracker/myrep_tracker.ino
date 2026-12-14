/*
 * MyRep Tracker — firmware de référence (protocole BLE v1)
 * ----------------------------------------------------------------------------
 * Cible     : ESP32 / ESP32-C3 (Arduino core 3.x) + IMU MPU-6050 (I2C, 0x68)
 * Bibliothèque : NimBLE-Arduino (h2zero) >= 1.4
 *
 * Ce firmware implémente EXACTEMENT le protocole décrit dans docs/protocole-ble.md et
 * attendu par l'application (components/device/protocol.ts). Il n'a pas encore été validé
 * sur le boîtier réel : les seuils de détection (section RÉGLAGES) sont à ajuster sur
 * prototype, exercice par exercice.
 *
 * Autonomie : une CR2032 (~220 mAh) ne supporte pas les pics radio de l'ESP32 longtemps.
 * Le firmware n'émet qu'un paquet par répétition et passe en veille profonde au repos,
 * mais l'autonomie réelle doit être mesurée avant de figer le choix de la pile.
 */

#include <Arduino.h>
#include <Wire.h>
#include <NimBLEDevice.h>
#include <math.h>

// ============================================================================
// PROTOCOLE (identique à components/device/protocol.ts)
// ============================================================================
#define PROTOCOL_VERSION 1
#define FIRMWARE_REVISION "1.0.0"

static const char *SERVICE_UUID   = "6d797265-7000-4000-8000-000000000001";
static const char *REP_EVENT_UUID = "6d797265-7000-4000-8000-000000000002";
static const char *CONTROL_UUID   = "6d797265-7000-4000-8000-000000000003";
static const char *STATUS_UUID    = "6d797265-7000-4000-8000-000000000004";

enum Opcode : uint8_t { OP_START_SET = 0x01, OP_END_SET = 0x02, OP_CALIBRATE = 0x03, OP_IDENTIFY = 0x04, OP_SLEEP = 0x05 };
enum State : uint8_t { STATE_IDLE = 0, STATE_SET_ACTIVE = 1, STATE_CALIBRATING = 2 };
enum Flags : uint8_t { FLAG_BOUNCE = 1 << 0, FLAG_SWAY = 1 << 1, FLAG_PARTIAL = 1 << 2 };

// ============================================================================
// RÉGLAGES (à calibrer sur prototype)
// ============================================================================
#define PIN_LED            8       // LED d'état (GPIO8 sur ESP32-C3 SuperMini)
#define PIN_BATTERY_ADC    0       // pont diviseur sur la pile
#define SAMPLE_HZ          100
#define MOVE_THRESHOLD     0.06f   // m/s — en dessous, le boîtier est considéré immobile
#define MIN_ROM_M          0.12f   // déplacement minimal d'une rep (m) avant calibration
#define PARTIAL_RATIO      0.80f   // < 80 % de l'amplitude calibrée = rep partielle
#define BOUNCE_MAX_PAUSE   80      // ms — inversion plus rapide = rebond
#define SWAY_THRESHOLD     2.5f    // m/s² RMS horizontal
#define IDLE_SLEEP_MS      (5UL * 60UL * 1000UL)

// ============================================================================
// IMU MPU-6050 (registres, sans bibliothèque externe)
// ============================================================================
static const uint8_t MPU_ADDR = 0x68;
static const float ACC_SCALE = 9.80665f / 8192.0f;   // ±4 g
static const float GYR_SCALE = (M_PI / 180.0f) / 65.5f; // ±500 °/s

static void mpuWrite(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

static void mpuInit() {
  mpuWrite(0x6B, 0x00); // réveil
  mpuWrite(0x1A, 0x03); // filtre passe-bas ~44 Hz
  mpuWrite(0x1B, 0x08); // gyro ±500 °/s
  mpuWrite(0x1C, 0x08); // accéléro ±4 g
}

static bool mpuRead(float acc[3], float gyr[3]) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU_ADDR, (uint8_t)14) != 14) return false;
  int16_t raw[7];
  for (int i = 0; i < 7; i++) raw[i] = (Wire.read() << 8) | Wire.read();
  for (int i = 0; i < 3; i++) {
    acc[i] = raw[i] * ACC_SCALE;
    gyr[i] = raw[i + 4] * GYR_SCALE;
  }
  return true;
}

// ============================================================================
// BLE
// ============================================================================
static NimBLECharacteristic *repChar;
static NimBLECharacteristic *statusChar;
static NimBLECharacteristic *batteryChar;
static volatile bool clientConnected = false;

static State state = STATE_IDLE;
static uint8_t exerciseProfile = 0;
static uint8_t targetReps = 0;
static uint16_t repIndex = 0;
static float calibratedRom = 0;   // m (0 = non calibré)
static uint8_t calibrationReps = 0;
static uint32_t identifyUntil = 0;
static uint32_t lastActivity = 0;

static uint8_t batteryPercent() {
  // CR2032 : ~3,0 V pleine, ~2,4 V vide (approximation linéaire, à affiner).
  float volts = analogReadMilliVolts(PIN_BATTERY_ADC) * 2.0f / 1000.0f;
  float pct = (volts - 2.4f) / (3.0f - 2.4f) * 100.0f;
  return (uint8_t)constrain(pct, 0.0f, 100.0f);
}

static void publishStatus() {
  uint8_t payload[4] = {PROTOCOL_VERSION, batteryPercent(), state, 0};
  statusChar->setValue(payload, sizeof(payload));
  if (clientConnected) statusChar->notify();
  uint8_t battery = payload[1];
  batteryChar->setValue(&battery, 1);
}

static void putU16(uint8_t *b, int o, uint32_t v) { v = min<uint32_t>(v, 0xFFFF); b[o] = v & 0xFF; b[o + 1] = v >> 8; }
static void putU32(uint8_t *b, int o, uint32_t v) { for (int i = 0; i < 4; i++) b[o + i] = (v >> (8 * i)) & 0xFF; }

static void sendRep(uint32_t concentricMs, uint32_t eccentricMs, uint32_t pauseMs,
                    float meanVel, float peakVel, float romM, uint8_t flags) {
  repIndex++;
  uint8_t romPct = calibratedRom > 0 ? (uint8_t)constrain(romM / calibratedRom * 100.0f, 0.0f, 255.0f) : 100;
  if (calibratedRom > 0 && romM < calibratedRom * PARTIAL_RATIO) flags |= FLAG_PARTIAL;

  uint8_t p[20] = {0};
  p[0] = PROTOCOL_VERSION;
  p[1] = 0x01;
  putU16(p, 2, repIndex);
  putU32(p, 4, millis());
  putU16(p, 8, concentricMs);
  putU16(p, 10, eccentricMs);
  putU16(p, 12, (uint32_t)(meanVel * 1000.0f));
  putU16(p, 14, (uint32_t)(peakVel * 1000.0f));
  p[16] = romPct;
  p[17] = flags;
  putU16(p, 18, pauseMs);

  repChar->setValue(p, sizeof(p));
  if (clientConnected) repChar->notify();
}

class ServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *, NimBLEConnInfo &) override { clientConnected = true; lastActivity = millis(); }
  void onDisconnect(NimBLEServer *, NimBLEConnInfo &, int) override {
    clientConnected = false;
    state = STATE_IDLE;
    NimBLEDevice::startAdvertising();
  }
};

static void resetDetection();

class ControlCallbacks : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *c, NimBLEConnInfo &) override {
    NimBLEAttValue v = c->getValue();
    if (v.length() < 1) return;
    lastActivity = millis();
    switch (v[0]) {
      case OP_START_SET:
        exerciseProfile = v.length() > 1 ? v[1] : 0;
        targetReps = v.length() > 2 ? v[2] : 0;
        repIndex = 0;
        resetDetection();
        state = STATE_SET_ACTIVE;
        break;
      case OP_END_SET:
        state = STATE_IDLE;
        break;
      case OP_CALIBRATE:
        calibratedRom = 0;
        calibrationReps = 0;
        resetDetection();
        state = STATE_CALIBRATING;
        break;
      case OP_IDENTIFY:
        identifyUntil = millis() + 3000;
        break;
      case OP_SLEEP:
        esp_deep_sleep_start();
        break;
    }
    publishStatus();
  }
};

// ============================================================================
// DÉTECTION DES RÉPÉTITIONS
// ----------------------------------------------------------------------------
// 1. Gravité estimée par filtre passe-bas ; accélération linéaire projetée sur l'axe
//    vertical.
// 2. Intégration en vitesse, remise à zéro quand le boîtier est immobile (ZUPT) pour
//    supprimer la dérive.
// 3. Le premier mouvement d'une série fixe le sens « excentrique » ; une rep est validée
//    à la fin de la phase concentrique (retour à l'immobilité dans le sens opposé).
// ============================================================================
enum Phase { PH_REST, PH_ECCENTRIC, PH_BOTTOM, PH_CONCENTRIC };
static Phase phase = PH_REST;
static int8_t eccentricSign = 0;
static float gravity[3] = {0, 0, 9.81f};
static float velocity = 0, displacement = 0;
static uint32_t phaseStart = 0, eccentricMs = 0, bottomStart = 0, pauseMs = 0;
static float conVelSum = 0, conPeak = 0, horizSq = 0, romM = 0;
static uint32_t conSamples = 0, stillSince = 0;

static void resetDetection() {
  phase = PH_REST;
  eccentricSign = 0;
  velocity = displacement = 0;
}

static void processSample(const float acc[3], const float gyr[3], uint32_t now) {
  const float dt = 1.0f / SAMPLE_HZ;
  for (int i = 0; i < 3; i++) gravity[i] = gravity[i] * 0.98f + acc[i] * 0.02f;
  float gNorm = sqrtf(gravity[0] * gravity[0] + gravity[1] * gravity[1] + gravity[2] * gravity[2]);
  float lin[3] = {acc[0] - gravity[0], acc[1] - gravity[1], acc[2] - gravity[2]};
  float vertical = (lin[0] * gravity[0] + lin[1] * gravity[1] + lin[2] * gravity[2]) / gNorm;
  float horizontal2 = lin[0] * lin[0] + lin[1] * lin[1] + lin[2] * lin[2] - vertical * vertical;
  float gyroMag = sqrtf(gyr[0] * gyr[0] + gyr[1] * gyr[1] + gyr[2] * gyr[2]);

  velocity += vertical * dt;
  displacement += velocity * dt;

  bool still = fabsf(vertical) < 0.25f && gyroMag < 0.3f;
  if (still) {
    if (!stillSince) stillSince = now;
    if (now - stillSince > 60) velocity = 0; // ZUPT
  } else {
    stillSince = 0;
  }

  int8_t dir = velocity > MOVE_THRESHOLD ? 1 : velocity < -MOVE_THRESHOLD ? -1 : 0;

  switch (phase) {
    case PH_REST:
      if (dir != 0) {
        if (eccentricSign == 0) eccentricSign = dir; // le 1er mouvement de la série est la descente
        if (dir == eccentricSign) {
          phase = PH_ECCENTRIC;
          phaseStart = now;
          displacement = 0;
          horizSq = 0;
        }
      }
      break;

    case PH_ECCENTRIC:
      horizSq += horizontal2;
      if (dir == 0) {
        phase = PH_BOTTOM;
        eccentricMs = now - phaseStart;
        bottomStart = now;
        romM = fabsf(displacement);
      } else if (dir == -eccentricSign) { // inversion directe sans pause
        eccentricMs = now - phaseStart;
        romM = fabsf(displacement);
        bottomStart = now;
        phase = PH_CONCENTRIC;
        phaseStart = now;
        pauseMs = 0;
        conVelSum = conPeak = 0;
        conSamples = 0;
        displacement = 0;
      }
      break;

    case PH_BOTTOM:
      if (dir == -eccentricSign) {
        pauseMs = now - bottomStart;
        phase = PH_CONCENTRIC;
        phaseStart = now;
        conVelSum = conPeak = 0;
        conSamples = 0;
        displacement = 0;
      } else if (now - bottomStart > 4000) {
        resetDetection(); // pause trop longue : rep abandonnée
      }
      break;

    case PH_CONCENTRIC: {
      float v = fabsf(velocity);
      conVelSum += v;
      conSamples++;
      conPeak = max(conPeak, v);
      horizSq += horizontal2;
      if (dir == 0 && conSamples > 5) {
        uint32_t concentricMs = now - phaseStart;
        float concentricRom = fabsf(displacement);
        float rom = max(romM, concentricRom);
        if (rom >= MIN_ROM_M * (calibratedRom > 0 ? 0.5f : 1.0f)) {
          uint32_t samples = (eccentricMs + concentricMs) * SAMPLE_HZ / 1000 + 1;
          uint8_t flags = 0;
          if (pauseMs < BOUNCE_MAX_PAUSE) flags |= FLAG_BOUNCE;
          if (sqrtf(horizSq / samples) > SWAY_THRESHOLD) flags |= FLAG_SWAY;

          if (state == STATE_CALIBRATING) {
            calibratedRom = calibrationReps == 0 ? rom : (calibratedRom + rom) / 2.0f;
            if (++calibrationReps >= 2) {
              state = STATE_IDLE;
              publishStatus();
            }
          } else if (state == STATE_SET_ACTIVE) {
            sendRep(concentricMs, eccentricMs, pauseMs, conVelSum / conSamples, conPeak, rom, flags);
          }
          lastActivity = now;
        }
        phase = PH_REST;
        velocity = displacement = 0;
      }
      break;
    }
  }
}

// ============================================================================
void setup() {
  pinMode(PIN_LED, OUTPUT);
  Wire.begin();
  Wire.setClock(400000);
  mpuInit();

  NimBLEDevice::init("");
  String mac = NimBLEDevice::getAddress().toString().c_str();
  mac.replace(":", "");
  String name = "MyRep-" + mac.substring(mac.length() - 4);
  name.toUpperCase();
  NimBLEDevice::setDeviceName(name.c_str());
  NimBLEDevice::setPower(ESP_PWR_LVL_N0); // 0 dBm : portée suffisante à 1-2 m, économe

  NimBLEServer *server = NimBLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  NimBLEService *service = server->createService(SERVICE_UUID);
  repChar = service->createCharacteristic(REP_EVENT_UUID, NIMBLE_PROPERTY::NOTIFY);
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

  NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);
  adv->setName(name.c_str());
  adv->start();

  lastActivity = millis();
}

void loop() {
  static uint32_t nextSample = 0;
  static uint32_t lastStatus = 0;
  uint32_t now = millis();

  if (now >= nextSample) {
    nextSample = now + 1000 / SAMPLE_HZ;
    float acc[3], gyr[3];
    if (mpuRead(acc, gyr) && state != STATE_IDLE) processSample(acc, gyr, now);
  }

  // LED : clignotement rapide pour « Identifier », bref flash toutes les 2 s sinon.
  bool led = identifyUntil > now ? ((now / 120) % 2) : ((now % 2000) < 30);
  digitalWrite(PIN_LED, led);

  if (now - lastStatus > 30000) {
    lastStatus = now;
    publishStatus();
  }

  // Veille profonde après inactivité (réveil : interruption de mouvement de l'IMU à câbler).
  if (!clientConnected && now - lastActivity > IDLE_SLEEP_MS) {
    esp_deep_sleep_start();
  }
}
