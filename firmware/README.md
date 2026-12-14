# Firmware du boîtier MyRep

`myrep_tracker/myrep_tracker.ino` est un firmware **volontairement simple** : il lit un
accéléromètre 3 axes 100 fois par seconde et envoie les mesures brutes au téléphone en
Bluetooth, par paquets de 10. **Tout le reste est fait par l'application** (comptage des
répétitions, demi-reps, amplitude, vitesse, mouvements parasites) : on améliore l'algorithme
sans jamais reflasher le boîtier.

État : écrit pour correspondre exactement à l'application (`components/device/protocol.ts`),
**pas encore validé sur le boîtier réel**.

## Matériel

- ESP32-C3 (ou ESP32 classique), Arduino core 3.x.
- Un accéléromètre 3 axes en I2C. Trois capteurs courants sont prêts : **ADXL345**,
  **MPU-6050/6500** (seul l'accéléromètre est utilisé), **LIS3DH**.
  Il suffit de garder la bonne ligne `#define SENSOR_…` en haut du fichier.
- Câblage I2C : SDA, SCL, 3,3 V, GND (broches I2C par défaut de la carte).

## Compilation (une seule fois)

1. Arduino IDE › Préférences › URL de cartes : ajouter les cartes ESP32 (Espressif), puis
   Gestionnaire de cartes › « esp32 ».
2. Gestionnaire de bibliothèques : **NimBLE-Arduino** (h2zero), version 2.x.
3. Carte « ESP32C3 Dev Module », choisir le port USB, Téléverser.

## Fixation

Le boîtier doit être **fixé rigidement sur la charge** : la barre, le haltère, ou **la pile de
poids** pour les machines et les poulies (tirage vertical ou horizontal, extensions…). La charge
montant toujours pendant l'effort, le comptage fonctionne de la même façon partout. Peu importe
son orientation : l'application retrouve la verticale toute seule, à condition que le boîtier
soit immobile une demi-seconde avant la première répétition.

## Vérifier sans l'application

Avec nRF Connect (iOS/Android) : se connecter à `MyRep-XXXX`, s'abonner à la caractéristique
`…0005` : un paquet de 70 octets arrive toutes les 100 ms.

## Point d'attention : l'alimentation

L'envoi continu (10 paquets/s) consomme plus qu'un envoi par répétition. Prévoir une petite
batterie LiPo rechargeable plutôt qu'une pile bouton, et mesurer l'autonomie sur prototype.
