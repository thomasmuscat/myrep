# Protocole Bluetooth du boîtier MyRep — v1

Source de vérité côté application : `components/device/protocol.ts`.
Implémentation de référence côté boîtier : `firmware/myrep_tracker/myrep_tracker.ino`.
Toute évolution doit modifier les trois fichiers et incrémenter la version.

## Principe

Le boîtier (ESP32 + accéléromètre/gyroscope) **détecte lui-même les répétitions** et
n'envoie qu'un paquet de 20 octets par répétition. Il ne diffuse jamais le flux brut de
l'IMU : c'est indispensable pour l'autonomie d'une pile CR2032.

## Annonce

- Nom annoncé : `MyRep-XXXX` (4 derniers caractères de l'adresse MAC).
- UUID de service annoncé : `6d797265-7000-4000-8000-000000000001`.

## Services et caractéristiques

| Élément | UUID | Propriétés |
|---|---|---|
| Service MyRep | `6d797265-7000-4000-8000-000000000001` | — |
| RepEvent | `6d797265-7000-4000-8000-000000000002` | notify |
| Control | `6d797265-7000-4000-8000-000000000003` | write (avec réponse) |
| Status | `6d797265-7000-4000-8000-000000000004` | read, notify |
| Battery Service (SIG) | `0x180F` / niveau `0x2A19` | read, notify |
| Device Information (SIG) | `0x180A` / firmware `0x2A26` | read |

Entiers en **little-endian**.

### RepEvent (20 octets)

| Octet | Type | Contenu |
|---|---|---|
| 0 | u8 | version du protocole (1) |
| 1 | u8 | type de paquet (`0x01` = répétition) |
| 2 | u16 | index de la rep dans la série (à partir de 1) |
| 4 | u32 | horodatage du boîtier (ms depuis le démarrage) |
| 8 | u16 | durée concentrique (ms) |
| 10 | u16 | durée excentrique (ms) |
| 12 | u16 | vitesse moyenne concentrique (mm/s) |
| 14 | u16 | pic de vitesse concentrique (mm/s) |
| 16 | u8 | amplitude, % de la référence calibrée |
| 17 | u8 | drapeaux : bit 0 rebond, bit 1 balancement, bit 2 amplitude partielle |
| 18 | u16 | durée des pauses bas + haut (ms) |

### Control (écrit par l'application)

| Opcode | Arguments | Effet |
|---|---|---|
| `0x01` START_SET | profil d'exercice (u8), reps visées (u8, 0 = libre) | démarre la détection, remet l'index à 0 |
| `0x02` END_SET | — | arrête la détection |
| `0x03` CALIBRATE | — | mesure l'amplitude de référence sur les 2 reps suivantes |
| `0x04` IDENTIFY | — | fait clignoter la LED |
| `0x05` SLEEP | — | veille profonde (réveil par mouvement) |

Profils d'exercice : 0 générique, 1 mouvement vertical lourd (squat, soulevé de terre…),
2 poussée (développés), 3 tirage, 4 isolation (curl, élévations).

### Status (4 octets)

version (u8), batterie % (u8), état (u8 : 0 au repos, 1 série en cours, 2 calibration), réservé (u8).

## Tempo

L'application convertit le tempo cible (« 3-1-1-0 » = 3 s de descente, 1 s de pause en bas,
1 s de montée, 0 s en haut ; « X » = explosif) en note de respect, rep par rep, à partir des
durées excentrique et concentrique mesurées. Tolérance de ±10 %.

## Tester sans boîtier

Dans l'app : **Boîtier MyRep › Simulateur**. Le simulateur produit des paquets RepEvent
binaires identiques et les fait passer par le même décodeur. Pendant une séance, des boutons
déclenchent une rep propre, lente, partielle ou avec rebond, ou une série automatique au tempo.
Les données du simulateur ne sont jamais enregistrées dans le Power Index.

## Tester le vrai Bluetooth

Le Bluetooth ne fonctionne ni sur le web ni dans Expo Go. Il faut une build de développement :

```bash
npx expo run:ios      # ou : npx expo run:android
# ou, sans Mac : eas build --profile development --platform ios
```
