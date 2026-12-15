# Protocole Bluetooth du boîtier MyRep — v2

Source de vérité côté application : `components/device/protocol.ts`.
Implémentation de référence côté boîtier : `firmware/myrep_tracker/myrep_tracker.ino`.
Toute évolution doit modifier les trois fichiers et incrémenter la version.

## Principe

Version 2 : le boîtier contient **un simple accéléromètre** et envoie ses **mesures brutes**
(100 par seconde, par paquets de 10). L'application fait tout le travail d'analyse
(`components/device/repDetector.ts`) : verticale, retournements, répétitions, demi-reps,
amplitude, vitesse, gestes parasites. Le paquet RepEvent (v1) reste accepté pour un futur
boîtier qui compterait lui-même.

### AccelPacket (caractéristique `6d797265-7000-4000-8000-000000000005`, notify)

| Octets | Type | Contenu |
|---|---|---|
| 0 | u8 | version (2) |
| 1 | u8 | type (0x02) |
| 2–3 | u16 | numéro de paquet (repère les pertes) |
| 4–7 | u32 | horodatage de la première mesure (ms) |
| 8 | u8 | nombre de mesures n (10) |
| 9 | u8 | période entre deux mesures (ms) (10 = 100 Hz) |
| 10… | n × 3 × i16 | x, y, z en milli-g |

70 octets pour 10 mesures : MTU d'au moins 73 octets (l'application demande 185).

## Annonce

- Nom annoncé : `MyRep-XXXX` (4 derniers caractères de l'adresse MAC).
- UUID de service annoncé : `6d797265-7000-4000-8000-000000000001`.

## Services et caractéristiques

| Élément | UUID | Propriétés |
|---|---|---|
| Service MyRep | `6d797265-7000-4000-8000-000000000001` | — |
| RepEvent (v1, facultatif) | `6d797265-7000-4000-8000-000000000002` | notify |
| AccelPacket (v2) | `6d797265-7000-4000-8000-000000000005` | notify |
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

## Boîtier PCB v1.5 (nRF52832 + LIS2DH12, firmware 1.3.x)

Le boîtier actuel n'implémente pas le service MyRep v2 : l'application le reconnaît à son nom (« MyRep… ») et à son service `0x1234`, puis lit la caractéristique `0x1235` (Notify). Il n'accepte aucune commande : StartSet, Calibrate, etc. sont ignorés, et l'application fait tout elle-même.

| Firmware | Contenu d'une notification | Débit |
|---|---|---|
| 1.3.2 | texte `X:-30,Y:17,Z:985` (milli-g, 8 bits, 16 mg) | 10 Hz |
| prototype « MyRepProto » | texte `-30;17;85` | ~10 Hz |
| 1.4.0 (proposé) | paquet binaire AccelPacket v2 (voir plus haut) | 100 Hz, 12 bits, ±4 g |

Pour le texte (`components/device/legacyStream.ts`) :
- l'**unité** est déduite de la gravité : la norme médiane des 20 premières mesures vaut 1 g ;
- l'**horloge** est reconstruite à partir du rythme d'arrivée des notifications ;
- les mesures sont **ré-échantillonnées à 100 Hz** pour le détecteur.

Ce que donne la simulation à 10 Hz / 16 mg (`tests/legacy-stream.test.ts`) :
- reps comptées exactement, malgré les parasites ;
- vitesse à ±15 % ;
- environ 1 demi-répétition rapide sur 5 est écartée parce qu'elle est mesurée trop courte.

Le firmware 1.4.0 corrige ces défauts : à 100 Hz, la simulation donne 100 % de bons comptages.
