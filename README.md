# MyRep

Application de musculation (iOS, Android, web) associée à un boîtier connecté qui compte
les répétitions et mesure vitesse, amplitude et tempo.

- **App** : Expo 52 / React Native, expo-router, TypeScript
- **Back-end** : Supabase (Auth, Postgres + RLS, Edge Functions pour l'IA)
- **Boîtier** : ESP32 + IMU, Bluetooth Low Energy — protocole dans `docs/protocole-ble.md`

## Démarrer (Expo Go, SDK 58)

1. Installer **Expo Go** (version SDK 58) sur le téléphone.
2. Sur l'ordinateur :

```bash
cp .env.example .env        # renseigner l'URL et la clé « publishable » Supabase
npm install
npm start                   # ouvre directement en mode Expo Go
```

3. Scanner le QR code (appareil photo sur iPhone, application Expo Go sur Android).
   Téléphone et ordinateur doivent être sur le même Wi-Fi ; sinon : `npx expo start --go --tunnel`.

Dans Expo Go, tout fonctionne **sauf le Bluetooth réel** : utiliser le simulateur du boîtier.

### Build de développement (Bluetooth réel)

Le module Bluetooth natif n'existe pas dans Expo Go :

```bash
npx expo run:ios            # ou npx expo run:android
# sans Mac : eas build --profile development --platform ios
npm run start:dev-client
```

## Tester le boîtier sans boîtier

Dans l'app : **Exercices › icône Bluetooth** (ou Profil › Gérer) › **Simulateur** › Rechercher › Connecter.
Pendant une séance, des boutons déclenchent une rep propre, lente, partielle ou avec rebond,
ou une série automatique au tempo. Le simulateur envoie les mêmes paquets binaires que le
vrai boîtier ; ses données sont marquées « simulateur » et n'entrent jamais dans le Power Index.

## Vérifications

```bash
npm run check   # TypeScript + ESLint + tests
```

## Organisation

| Dossier | Contenu |
|---|---|
| `app/` | Écrans (routage par fichiers expo-router) |
| `components/device/` | Protocole BLE, transport Bluetooth réel, simulateur, analyse des séries |
| `components/` | Accès aux données (séances, historique, profil, IA, Power Index), composants |
| `constants/theme.ts` | Couleurs et polices de l'application (Ibrand pour logo et titres, Inter pour le texte) |
| `supabase/migrations/` | Schéma de la base (à appliquer dans l'ordre) |
| `supabase/functions/` | Edge Functions IA (`series-feedback`, `build-session`) |
| `supabase/maintenance/` | Requêtes de contrôle à lancer à la main |
| `firmware/` | Firmware de référence du boîtier (ESP32, NimBLE) |
| `tests/` | Tests du protocole, du simulateur et des statistiques |
| `docs/` | Protocole BLE ; `archive-bolt/` = notes de génération d'origine |

## Supabase

- Projet : `myrep` (région Paris). Le schéma complet = les fichiers de `supabase/migrations/`, dans l'ordre.
- Fonctions IA : `series-feedback` (modèle `gpt-6-luna`) et `build-session` (modèle `gpt-6.2-sol`),
  modifiables sans toucher au code via les secrets `OPENAI_MODEL_FEEDBACK` / `OPENAI_MODEL_SESSION`.
- Secret obligatoire : `OPENAI_API_KEY` (Supabase › Edge Functions › Secrets). Jamais dans l'app.
- Authentication › URL Configuration › Redirect URLs : `myrep://auth/reset-password`.
