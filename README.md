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
| `components/device/` | Protocole BLE, détection des reps depuis l'accéléromètre, simulateur, analyse et décision |
| `components/` | Accès aux données (séances, historique, profil, IA, Power Index), composants |
| `constants/theme.ts` | Couleurs et polices de l'application (Ibrand pour logo et titres, Inter pour le texte) |
| `supabase/migrations/` | Schéma de la base (à appliquer dans l'ordre) |
| `supabase/functions/` | Edge Functions IA sur Claude (`series-feedback`, `session-recap`, `build-session`) ; `_shared/coachGuide.ts` = guide de coaching du coach IA |
| `firmware/` | Firmware de référence du boîtier (ESP32, NimBLE) |
| `tests/` | Tests du protocole, du simulateur et des statistiques |
| `docs/` | Protocole BLE ; `archive-bolt/` = notes de génération d'origine |

## Analyse du boîtier (le cœur de MyRep)

Le boîtier est un **simple accéléromètre** qui envoie ses mesures brutes (100/s). Toute l'analyse
est dans l'application, en quatre étages :

1. **Détection** — `components/device/repDetector.ts` : verticale (gravité), vitesse sans dérive
   (filtre passe-haut à phase nulle), retournements placés sur les pauses ou les pics
   d'accélération, puis mesure de chaque montée : répétition, demi-répétition ou geste parasite
   ignoré. Réglages : `DETECTOR_SETTINGS`.
   **Amplitude de référence, sans étape de calibration** (`amplitudeReference.ts`) : une rep
   complète est un mouvement qu'on répète, donc la référence est la plus grande amplitude retrouvée
   sur au moins 2 reps de même hauteur (± 20 %). Un geste isolé, comme sortir ou reposer la barre,
   ne compte pas. La médiane des reps pleines (70 à 120 % de cette amplitude) absorbe le bruit de
   mesure. La référence vient de la série en cours, elle peut monter ou descendre. La mémoire par
   exercice ne sert qu'aux toutes premières reps, ou à voir qu'une série entière est en demi-reps
   (moins de 60 % de l'habitude). En fin de série, toutes les reps sont reclassées
   (`finalizeSetEvents`).
   **Affichage en direct** (`components/session/live/`) : `liveMotion.ts` estime en continu la
   position et la vitesse de la charge à partir des mesures brutes, et l'écran est redessiné environ
   15 fois par seconde. Trois vues au choix, mémorisées : Courbe, Jauge, Distance (plein écran).
   Pendant le repos, le récap de série affiche les courbes de vitesse réelles de chaque rep et
   l'amplitude rep par rep.
2. **Mesure de série** — `components/device/setAnalysis.ts` : vitesse de chaque rep, perte de
   vitesse, amplitude, demi-reps, rebonds, balancements, tempo, puissance, qualité.
3. **Décision** — `components/device/setDecision.ts` : règles fixes (fin de série qui ralentit →
   trop lourd ; objectif manqué → baisser ; demi-reps → technique ; rapide sur toutes les séries →
   monter). Toutes les formules, sans connexion. Seuils : `THRESHOLDS`.
4. **Coach IA** (Premium) — Claude reçoit tout et explique ou nuance, sans jamais proposer plus
   lourd que le moteur quand celui-ci conseille de garder ou de baisser.

Le boîtier se fixe toujours sur la charge (barre, haltère, ou pile de poids des machines et poulies) :
l'effort la fait toujours monter, quel que soit l'exercice.

Tests : `components/device/rawSignal.ts` génère des données d'accéléromètre réalistes (bruit,
boîtier penché, rebonds, gestes parasites) ; `tests/rep-detector.test.ts` vérifie le comptage,
la vitesse (±12 %), les demi-reps, le rebond, le tempo lent, sur 12 séries tirées au hasard.

**Mode labo** (Boîtier › Mode labo) : enregistrer une vraie série, annoter ce que tu as fait (rep,
demi-rep, parasite), comparer avec l'algorithme et exporter le fichier. Les fichiers placés dans
`tests/recordings/` sont rejoués automatiquement par `npm test`.

Sans boîtier : le **simulateur** produit des données brutes réalistes qui passent par le même
algorithme (séries types : facile, fin qui ralentit, demi-reps, trop lourd). Les séances au
simulateur sont des séances de test : rien n'est enregistré.

## Supabase

- Projet : `myrep` (région Paris), déjà configuré dans `constants/supabase.ts` (aucun `.env` à créer). Le schéma complet = les fichiers de `supabase/migrations/`, dans l'ordre.
- Coach IA : Claude (Anthropic), appelé uniquement par les Edge Functions :
  - `series-feedback` : conseil après chaque série (formule **Premium**, modèle `claude-haiku-5-5`) ;
  - `session-recap` : récap de fin de séance, conservé dans l'historique (formules **Coach** et **Premium**, `claude-sonnet-5-5`) ;
  - `build-session` : conversation avec le coach et création de programmes sur plusieurs semaines,
    enregistrés directement dans « Mes séances » (formules **Coach** et **Premium**, `claude-sonnet-5-5`).
  Modèles modifiables sans toucher au code via les secrets `CLAUDE_MODEL_FEEDBACK`, `CLAUDE_MODEL_RECAP`, `CLAUDE_MODEL_COACH`.
- Le savoir du coach est dans `supabase/functions/_shared/coachGuide.ts` (méthodes, périodisation, vitesse,
  sécurité). Il est mis en cache par l'API : le modifier puis redéployer les trois fonctions.
- Formules (table `ai_subscription_plans`) : Gratuit (sans IA), Coach (60 utilisations/mois), Premium (3 000/mois).
  Les prix sont provisoires ; le paiement n'est pas encore branché.
- Secret obligatoire : `ANTHROPIC_API_KEY` (Supabase › Edge Functions › Secrets), créée sur platform.claude.com. Jamais dans l'app.
- Authentication › URL Configuration › Redirect URLs : `myrep://auth/reset-password`.

## Ce que la vitesse révèle sur la durée (`components/velocityProfile.ts`)

Chaque série mesurée par le boîtier est gardée dans l'historique, avec sa charge et la vitesse de sa meilleure rep. L'application en tire, sans rien demander de plus :
- le **profil charge-vitesse** de chaque exercice : une droite, qui descend quand la charge monte ;
- le **1RM estimé sans test de max** (écran MPI) : la charge où la droite atteint la vitesse d'une rep maximale, propre à chaque exercice (0,30 m/s au squat, 0,17 m/s au développé couché…) ;
- la **force à charge égale** (écran Stats et accueil) : la vitesse ramenée à une même charge, semaine après semaine ;
- la **forme mesurée** (accueil) : la dernière séance comparée à ce que le profil prévoyait.

Les séances au simulateur ne comptent jamais. Les trophées de la catégorie **Boîtier MyRep** (Série parfaite, Métronome, Éclair, Force prouvée) sont calculés à partir des mêmes mesures.
