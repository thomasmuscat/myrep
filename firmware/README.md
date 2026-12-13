# Firmware du boîtier MyRep

`myrep_tracker/myrep_tracker.ino` est un firmware **de référence** qui implémente le
protocole Bluetooth attendu par l'application (voir `docs/protocole-ble.md`).

État : écrit pour correspondre exactement à l'application, **pas encore validé sur le
boîtier réel**. Les seuils de détection (section RÉGLAGES) devront être ajustés sur prototype.

## Matériel visé

- ESP32-C3 (ou ESP32 classique) — Arduino core 3.x
- IMU MPU-6050 en I2C (adresse 0x68). Pour un autre capteur (BMI270, LSM6DS3…), seule la
  section « IMU » est à remplacer.
- LED d'état, pont diviseur pour mesurer la pile.

## Compilation

1. Arduino IDE ou PlatformIO, carte « ESP32C3 Dev Module ».
2. Bibliothèque : **NimBLE-Arduino** (h2zero), version 1.4 ou plus.
3. Téléverser, puis dans l'app : Boîtier MyRep › Bluetooth › Rechercher.

## Vérifier sans l'application

Avec nRF Connect (iOS/Android) : se connecter à `MyRep-XXXX`, écrire `01 00 0A` dans la
caractéristique Control (début de série, 10 reps), s'abonner à RepEvent puis bouger le
boîtier : un paquet de 20 octets doit arriver à chaque répétition.

## Point d'attention : l'alimentation

Une CR2032 délivre mal les pics de courant de la radio de l'ESP32. Mesurer la consommation
réelle sur prototype ; un nRF52 ou une petite batterie LiPo rechargeable sont des alternatives
si l'autonomie est insuffisante.
