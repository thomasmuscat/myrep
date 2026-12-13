# 🚀 Guide d'Utilisation - Génération de Séances avec ChatGPT

Ce guide explique comment générer des séances d'entraînement personnalisées avec ChatGPT qui sont **directement compatibles** avec l'application MyRep.

---

## 📦 Fichiers Disponibles

Vous disposez de 3 fichiers :

1. **`PROMPT_CHATGPT_COACHING.md`** : Documentation complète avec explications détaillées
2. **`PROMPT_CHATGPT_RAPIDE.txt`** : Version courte du prompt pour génération rapide
3. **`EXEMPLE_SEANCE_GENEREE.json`** : Exemple de séance générée au bon format

---

## 🎯 Méthode Rapide (5 minutes)

### Étape 1 : Préparer vos Informations

Notez ces informations sur vous :
- **Âge** : ___ ans
- **Taille** : ___ cm
- **Poids** : ___ kg
- **Niveau** : beginner / intermediate / advanced / expert
- **Objectif** : Force / Hypertrophie / Endurance / Perte de poids / etc.
- **Fréquence** : ___ fois par semaine
- **Matériel disponible** : Liste ou "Complet"

### Étape 2 : Ouvrir le Fichier `PROMPT_CHATGPT_RAPIDE.txt`

1. Ouvrez le fichier `PROMPT_CHATGPT_RAPIDE.txt`
2. Remplacez les valeurs entre crochets `[...]` par vos informations
3. Remplissez la section CONTRAINTES avec vos besoins du jour

**Exemple de remplissage :**

```
PROFIL:
- Âge: 28 ans
- Taille: 175cm, Poids: 75kg
- Niveau: intermediate
- Objectif: Hypertrophie
- Fréquence: 4x/semaine
- Matériel: Complet

CONTRAINTES:
- Temps: 60 minutes
- Priorités: Pectoraux, Épaules, Triceps
- À éviter: Développé nuque
```

### Étape 3 : Copier-Coller dans ChatGPT

1. Copiez **TOUT** le contenu du fichier (prompt + vos infos)
2. Allez sur [ChatGPT](https://chat.openai.com)
3. Collez le prompt complet
4. Appuyez sur Entrée

### Étape 4 : Récupérer le JSON

ChatGPT va générer une réponse au format JSON. Elle ressemblera à ceci :

```json
{
  "session_name": "Push Day - Hypertrophie",
  "estimated_duration_min": 60,
  "warmup": {
    "duration_min": 8,
    "exercises": ["..."]
  },
  "main_exercises": [
    {
      "name": "Développé couché barre",
      "sets": 4,
      "reps": "8",
      "weight_kg": 80,
      ...
    }
  ],
  ...
}
```

### Étape 5 : Utiliser dans l'Application

**Option A : Création Manuelle**
1. Ouvrez MyRep
2. Allez dans "Créer une séance"
3. Remplissez avec les exercices du JSON généré

**Option B : Via le Coach IA (Recommandé)**
1. Ouvrez MyRep → "Coach IA"
2. Envoyez le message : "Crée-moi une séance pour [objectif]"
3. Le système génère automatiquement la séance

**Option C : Import Futur (À venir)**
- Fonctionnalité d'import JSON direct en développement

---

## 📋 Utilisation Avancée

### Personnaliser selon vos Besoins

#### Pour une Séance de Force

Modifiez la section CONTRAINTES :
```
CONTRAINTES:
- Temps: 75 minutes
- Priorités: Exercices poly-articulaires, Force maximale
- Reps: 3-6 par série, RPE 8-9, Repos 3-5 min
- À éviter: Exercices d'isolation
```

#### Pour une Séance d'Endurance

```
CONTRAINTES:
- Temps: 45 minutes
- Priorités: Circuit training, Cardio métabolique
- Reps: 15-25, RPE 6-8, Repos 30-60s
- À éviter: Charges lourdes
```

#### Pour une Séance avec Blessure

```
PROFIL:
- Blessures: Douleur genou droit, éviter flexion profonde

CONTRAINTES:
- À éviter: Squat profond, Fentes, Jump
- Priorités: Exercices haut du corps, Travail unilatéral prudent
```

### Inclure votre Historique

Pour des recommandations plus précises :

```
HISTORIQUE:
- 15/02: Développé couché 4x8 @ 80kg, Rowing 4x10 @ 60kg, Volume total: 3200kg
- 13/02: Squat 5x5 @ 100kg, RDL 3x10 @ 80kg, Volume total: 4900kg
- 10/02: Full body 8 exercices, 55min, Volume: 2800kg
```

ChatGPT utilisera ces données pour :
- Recommander des charges appropriées
- Assurer une progression logique
- Éviter le surentraînement

---

## ✅ Checklist de Validation

Avant d'utiliser le JSON généré, vérifiez :

- [ ] **Syntaxe JSON valide** : Testez sur [jsonlint.com](https://jsonlint.com)
- [ ] **Tous les champs présents** : session_name, warmup, main_exercises, etc.
- [ ] **Charges réalistes** : Pas 150kg de développé couché pour un débutant !
- [ ] **Tempo au bon format** : "X-X-X-X" (ex: "2-0-2-0")
- [ ] **RPE entre 1-10** : Vérifiez que c'est cohérent
- [ ] **Repos cohérents** : 60-180s selon intensité

---

## 🔧 Résolution de Problèmes

### "ChatGPT n'a pas généré de JSON"

**Solution :** Ajoutez à la fin de votre prompt :
```
IMPORTANT: Réponds UNIQUEMENT avec le JSON, sans texte avant ou après.
```

### "Le JSON a des erreurs de syntaxe"

**Solution :** Copiez la réponse de ChatGPT et collez-la sur jsonlint.com pour identifier l'erreur. Corrigez manuellement ou demandez à ChatGPT :
```
Le JSON contient une erreur. Peux-tu le corriger et me le renvoyer ?
```

### "Les charges suggérées sont irréalistes"

**Solution :** Ajoutez plus de détails sur vos charges habituelles :
```
HISTORIQUE:
- Je développe couché habituellement 75kg pour 8 reps
- Mon squat max est 110kg
- J'utilise des haltères de 24kg pour le développé incliné
```

### "La séance est trop longue/courte"

**Solution :** Précisez dans les contraintes :
```
CONTRAINTES:
- Temps: Exactement 50 minutes (strict)
- Si nécessaire, réduire le nombre d'exercices
```

---

## 💡 Astuces Pro

### 1. Créez des Templates

Sauvegardez des versions pré-remplies pour vos séances types :
- `prompt_push_day.txt`
- `prompt_leg_day.txt`
- `prompt_full_body.txt`

### 2. Progressez Intelligemment

Après chaque séance, notez :
- Les charges réellement utilisées
- Le RPE ressenti
- Les ajustements nécessaires

Incluez ces infos dans le prochain prompt pour des recommandations plus précises.

### 3. Variez les Demandes

Essayez différentes formulations :
- "Crée une séance avec focus excentrique"
- "Séance minimaliste 5 exercices maximum"
- "Programme superset antagonistes"
- "Séance avec technique rest-pause"

### 4. Exploitez l'Historique

Plus vous donnez d'historique à ChatGPT, meilleures sont les recommandations :
```
HISTORIQUE (3 derniers mois):
- Volume moyen par semaine: 18,000kg
- Progression développé couché: 70kg → 82.5kg
- Meilleure séance jambes: 5,200kg volume total
- Tendance: +12% volume sur 12 semaines
```

---

## 📊 Comprendre le Format JSON

### Structure Complète

```json
{
  "session_name": "Nom descriptif",              // Titre de votre séance
  "estimated_duration_min": 60,                  // Durée estimée

  "warmup": {                                     // Échauffement
    "duration_min": 8,                           // Durée
    "exercises": ["ex1", "ex2", "ex3"]           // Liste des exercices
  },

  "main_exercises": [                            // Exercices principaux
    {
      "name": "Développé couché",                // Nom de l'exercice
      "sets": 4,                                 // Nombre de séries
      "reps": "8",                               // Reps (nombre ou "8-12")
      "weight_kg": 80,                           // Charge en kg
      "rpe": 8,                                  // Difficulté perçue (1-10)
      "tempo": "2-1-2-0",                        // Rythme d'exécution
      "rest_seconds": 120,                       // Repos en secondes
      "notes": "Instructions techniques..."      // Conseils d'exécution
    }
  ],

  "progression_plan": "Comment progresser...",   // Plan pour la suite
  "coaching_notes": "Notes importantes..."       // Conseils généraux
}
```

### Comprendre le Tempo

Format : `"concentric-pause-eccentric-pause"`

**Exemples :**
- `"2-0-2-0"` : 2s montée, pas de pause, 2s descente, pas de pause (standard)
- `"1-0-3-0"` : 1s montée, pas de pause, 3s descente (focus excentrique)
- `"2-1-2-1"` : Avec pauses de 1s en haut et en bas (tension continue)
- `"1-0-1-0"` : Explosif (force/puissance)

### Comprendre le RPE

**RPE = Rate of Perceived Exertion** (Échelle de 1 à 10)

- **1-3** : Très facile, échauffement
- **4-5** : Modéré, peut parler facilement
- **6-7** : Difficile, approche de la limite
- **8** : Très difficile, 2-3 reps en réserve
- **9** : Extrêmement difficile, 1 rep en réserve
- **10** : Échec musculaire, impossible de faire une rep de plus

---

## 🎓 Exemples de Prompts Complets

### Exemple 1 : Débutant Full Body

```
PROFIL:
- Âge: 22 ans
- Taille: 168cm, Poids: 62kg
- Niveau: beginner
- Objectif: Prise de masse musculaire
- Fréquence: 3x/semaine
- Matériel: Complet (salle de sport)

CONTRAINTES:
- Temps: 50 minutes
- Priorités: Apprendre les mouvements de base
- À éviter: Exercices trop techniques
- Focus: Full body, exercices simples et sûrs

HISTORIQUE:
Aucun (première séance)
```

### Exemple 2 : Avancé Jambes

```
PROFIL:
- Âge: 30 ans
- Taille: 180cm, Poids: 88kg
- Niveau: advanced
- Objectif: Hypertrophie quadriceps
- Fréquence: 5x/semaine (PPL x2 + Upper)
- Matériel: Complet

CONTRAINTES:
- Temps: 80 minutes
- Priorités: Quadriceps, volume élevé
- À éviter: Soulevé de terre (déjà fait la veille)
- Focus: Techniques d'intensification bienvenues

HISTORIQUE:
- 16/02: Leg Day - Squat 5x5 @ 140kg, Presse 4x12 @ 220kg, Leg ext 4x15 @ 70kg
- 14/02: Upper - Volume 4,500kg
- 12/02: Pull - Volume 3,800kg
- Progression: +8% volume jambes sur 4 semaines
```

### Exemple 3 : Intermédiaire Home Workout

```
PROFIL:
- Âge: 26 ans
- Taille: 172cm, Poids: 70kg
- Niveau: intermediate
- Objectif: Maintien de la masse, perte de gras
- Fréquence: 4x/semaine
- Matériel: Haltères 5-25kg, Barre 20kg + 60kg de disques, Banc ajustable

CONTRAINTES:
- Temps: 45 minutes (strict)
- Priorités: Efficacité maximale avec matériel limité
- À éviter: Exercices nécessitant machines
- Focus: Supersets pour gagner du temps

HISTORIQUE:
- Dernière semaine: 4 séances home workout, volume total 12,000kg
- Développé couché: 3x10 @ 60kg (max actuel)
- Squat: 4x8 @ 70kg
```

---

## 📱 Intégration avec l'Application MyRep

### Workflow Complet

```
1. Générer séance ChatGPT
           ↓
2. Copier le JSON
           ↓
3. Ouvrir MyRep App
           ↓
4. Aller dans "Créer séance"
           ↓
5. Remplir avec les exercices
           ↓
6. Sauvegarder
           ↓
7. Lancer la séance
           ↓
8. Suivre en temps réel
           ↓
9. Enregistrer les performances
```

### Champs à Remplir dans l'App

Pour chaque exercice du JSON, remplissez dans l'app :

| Champ JSON | Champ App |
|------------|-----------|
| `name` | Nom de l'exercice |
| `sets` | Nombre de séries |
| `reps` | Répétitions cibles |
| `weight_kg` | Charge de départ |
| `rest_seconds` | Temps de repos |
| `notes` | Notes techniques |

Les champs `rpe` et `tempo` sont **optionnels** dans l'app mais peuvent être notés dans les notes de l'exercice.

---

## 🎯 Prochaines Étapes

1. **Testez avec le prompt rapide** (`PROMPT_CHATGPT_RAPIDE.txt`)
2. **Consultez l'exemple** (`EXEMPLE_SEANCE_GENEREE.json`)
3. **Créez votre première séance** avec ChatGPT
4. **Ajustez les charges** selon vos capacités réelles
5. **Suivez la progression** semaine après semaine

---

## 📞 Besoin d'Aide ?

- Consultez `PROMPT_CHATGPT_COACHING.md` pour la doc complète
- Vérifiez `EXEMPLE_SEANCE_GENEREE.json` pour voir le format attendu
- Testez votre JSON sur [jsonlint.com](https://jsonlint.com)

**Bon entraînement ! 💪**
