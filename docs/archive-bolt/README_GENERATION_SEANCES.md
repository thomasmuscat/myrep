# 🏋️ Système de Génération de Séances avec ChatGPT

Ce dossier contient tout ce qu'il faut pour générer des séances d'entraînement personnalisées via ChatGPT, **100% compatibles** avec l'application MyRep.

---

## 📁 Fichiers Disponibles

| Fichier | Description | Version | Utilisation |
|---------|-------------|---------|-------------|
| `COMMENT_REMPLIR_LE_PROMPT.md` | 📝 **Comment remplir le prompt** | **2.0** | **🎯 COMMENCE ICI** |
| `QUICK_START_CHATGPT.md` | ⚡ Démarrage rapide (2 min) | **2.0** | Génération immédiate |
| `PROMPT_CHATGPT_RAPIDE.txt` | 📋 Prompt prêt à l'emploi | **2.0** | À remplir et utiliser |
| `EXEMPLE_SEANCE_GENEREE.json` | 💡 Exemple Push Day | **2.0** | Format standard |
| `EXEMPLE_SEANCE_TECHNIQUES_AVANCEES.json` | 🔥 Exemple Legs Day | **2.0** | Techniques avancées |
| `GUIDE_UTILISATION_CHATGPT.md` | 📖 Guide complet | 1.0 | Comprendre le système |
| `TEMPLATE_VIERGE.txt` | 📝 Template | 1.0 | Alternative |
| `PROMPT_CHATGPT_COACHING.md` | 📋 Documentation | 1.0 | Référence complète |
| `CHANGELOG_PROMPTS_V2.md` | 📝 Notes v2.0 | **2.0** | Nouveautés |
| `INDEX_PROMPTS.md` | 🗂️ Index | **2.0** | Navigation |
| `README_GENERATION_SEANCES.md` | 📌 Ce fichier | 2.0 | Vue d'ensemble |

---

## 🚀 Démarrage Rapide (2 minutes)

### ⚡ NOUVEAU - Version 2.0 Disponible !

Le prompt a été mis à jour avec :
- ✅ **35 exercices** listés (noms exacts garantis)
- ✅ **12 techniques d'intensification** documentées
- ✅ Champ `"technique"` obligatoire dans le JSON
- ✅ Temps de repos contextuels par objectif
- ✅ Échelle RPE clarifiée
- ✅ Exemples de charges réalistes

👉 **Consultez `CHANGELOG_PROMPTS_V2.md` pour tous les détails**

---

### Option 1 : Utilisation Express (RECOMMANDÉ)

1. Ouvrez `PROMPT_CHATGPT_RAPIDE.txt` **(v2.0)**
2. Remplissez vos infos (âge, poids, niveau, etc.)
3. Copiez tout le contenu
4. Collez dans [ChatGPT](https://chat.openai.com)
5. Récupérez le JSON généré
6. Utilisez-le dans l'app MyRep

### Option 2 : Template Personnalisé

1. Ouvrez `TEMPLATE_VIERGE.txt`
2. Remplissez tous les champs marqués `_____`
3. Copiez et collez dans ChatGPT
4. Récupérez et utilisez le JSON

### Option 3 : Via le Coach IA de l'App

1. Ouvrez MyRep → "Coach IA"
2. Dites : "Crée-moi une séance pour [objectif]"
3. Le système génère automatiquement
4. Sauvegardez ou lancez directement

---

## 🎯 Cas d'Usage

### Je débute en musculation
→ Utilisez le `GUIDE_UTILISATION_CHATGPT.md` section "Exemple 1"

### J'ai un programme précis en tête
→ Utilisez `TEMPLATE_VIERGE.txt` et spécifiez vos contraintes

### Je veux juste une séance rapide
→ Utilisez `PROMPT_CHATGPT_RAPIDE.txt`

### Je veux comprendre le système
→ Lisez `PROMPT_CHATGPT_COACHING.md`

### Je veux voir un exemple
→ Ouvrez `EXEMPLE_SEANCE_GENEREE.json`

---

## ✅ Format de Sortie (v2.0)

ChatGPT génère un JSON structuré ainsi :

```json
{
  "session_name": "Nom de la séance",
  "estimated_duration_min": 60,
  "warmup": {
    "duration_min": 8,
    "exercises": ["Ex1", "Ex2"]
  },
  "main_exercises": [
    {
      "name": "Développé couché",  ← Nom EXACT de la liste
      "sets": 4,
      "reps": "8",
      "weight_kg": 80,
      "rpe": 8,
      "tempo": "2-1-2-0",
      "rest_seconds": 120,
      "technique": "standard",  ← NOUVEAU (obligatoire v2.0)
      "notes": "Instructions techniques"
    }
  ],
  "progression_plan": "Comment progresser",
  "coaching_notes": "Conseils du coach"
}
```

**⚠️ NOUVEAUTÉ v2.0 :**
- Champ `"technique"` maintenant **OBLIGATOIRE**
- Valeurs possibles : `"standard"`, `"superset"`, `"dropset"`, `"pyramid"`, etc.
- Les noms d'exercices doivent être **EXACTS** (voir liste dans le prompt)

---

## 🔍 Comprendre les Paramètres

### Tempo : "X-X-X-X"

Format : `"concentrique-pause-excentrique-pause"`

| Tempo | Description | Usage |
|-------|-------------|-------|
| `"2-0-2-0"` | Standard | Force, hypertrophie générale |
| `"1-0-1-0"` | Explosif | Force explosive, puissance |
| `"3-1-3-0"` | Contrôlé | Hypertrophie, apprentissage technique |
| `"2-0-4-0"` | Excentrique lent | Hypertrophie maximale |
| `"1-1-3-1"` | Avec pauses | Connexion esprit-muscle |

### RPE : Échelle 1-10

| RPE | Description | Reps en réserve |
|-----|-------------|-----------------|
| 5-6 | Modéré | 4-5 reps |
| 7 | Difficile | 3 reps |
| 8 | Très difficile | 2 reps |
| 9 | Extrême | 1 rep |
| 10 | Échec | 0 rep |

### Repos entre Séries

| Objectif | Repos recommandé |
|----------|------------------|
| Force maximale | 3-5 min |
| Hypertrophie | 60-120s |
| Endurance | 30-60s |
| Circuit training | 0-30s |

---

## 📊 Workflow Complet

```
┌─────────────────────────────────────────────────────────┐
│  1. Remplir le template avec vos infos                 │
│     (âge, niveau, objectif, contraintes)               │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  2. Copier-coller le prompt dans ChatGPT               │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  3. ChatGPT génère un JSON structuré                   │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  4. Valider le JSON sur jsonlint.com (optionnel)       │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  5. Utiliser dans MyRep App                            │
│     • Créer manuellement l'exercice                    │
│     • Ou via Coach IA (automatique)                    │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  6. Lancer la séance et suivre les performances        │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  7. Enregistrer les résultats (charges, reps, RPE)     │
└────────────────┬────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────┐
│  8. Utiliser l'historique pour la prochaine séance     │
└─────────────────────────────────────────────────────────┘
```

---

## 💡 Conseils d'Utilisation

### ✅ Bonnes Pratiques

- **Soyez précis** : Plus vous donnez d'infos, meilleures sont les recommandations
- **Testez les charges** : Commencez 10% plus léger que suggéré si vous débutez
- **Notez vos performances** : Utilisez l'historique pour progresser intelligemment
- **Variez les demandes** : Changez de focus chaque séance (force, hypertrophie, endurance)
- **Incluez l'historique** : ChatGPT adapte mieux avec vos performances passées

### ❌ Erreurs à Éviter

- Ne pas remplir tous les champs → Recommandations génériques
- Mentir sur son niveau → Charges dangereuses ou trop légères
- Ignorer les blessures → Risque d'aggravation
- Ne pas ajuster les charges → Stagnation ou surentraînement
- Sauter l'échauffement → Risque de blessure

---

## 🔧 Dépannage

### Problème : "ChatGPT ne génère pas de JSON"

**Solution :**
```
Ajoute à la fin : "IMPORTANT: Réponds UNIQUEMENT en JSON sans texte avant/après"
```

### Problème : "Erreur de syntaxe JSON"

**Solution :**
1. Copiez le JSON généré
2. Allez sur [jsonlint.com](https://jsonlint.com)
3. Collez et corrigez les erreurs
4. Ou demandez à ChatGPT : "Corrige le JSON généré"

### Problème : "Les charges sont trop lourdes/légères"

**Solution :**
Ajoutez dans votre prompt :
```
HISTORIQUE:
- Je développe couché habituellement 70kg pour 8 reps
- Mon squat est 100kg pour 5 reps
```

### Problème : "La séance est trop longue"

**Solution :**
Dans CONTRAINTES, ajoutez :
```
- Temps: 45 minutes MAXIMUM (strict)
- Réduire le nombre d'exercices si nécessaire
```

---

## 🎓 Exemples de Séances Générées

### Push Day Hypertrophie (Intermédiaire)

```json
{
  "session_name": "Push Day - Hypertrophie",
  "estimated_duration_min": 60,
  "main_exercises": [
    {
      "name": "Développé couché barre",
      "sets": 4,
      "reps": "8",
      "weight_kg": 80,
      "rpe": 8,
      "tempo": "2-1-2-0",
      "rest_seconds": 180
    },
    ...
  ]
}
```
→ Voir `EXEMPLE_SEANCE_GENEREE.json` pour la version complète

### Full Body Débutant (45min)

```json
{
  "session_name": "Full Body Initiation",
  "estimated_duration_min": 45,
  "main_exercises": [
    {
      "name": "Goblet Squat",
      "sets": 3,
      "reps": "12",
      "weight_kg": 12,
      "rpe": 6,
      ...
    }
  ]
}
```

### Leg Day Avancé (80min)

```json
{
  "session_name": "Leg Day Volume Élevé",
  "estimated_duration_min": 80,
  "main_exercises": [
    {
      "name": "Squat barre",
      "sets": 5,
      "reps": "5",
      "weight_kg": 140,
      "rpe": 9,
      ...
    }
  ]
}
```

---

## 📈 Progression

### Semaine 1-2 : Apprentissage
- Utilisez le JSON comme base
- Ajustez les charges selon vos sensations
- Notez vos performances réelles

### Semaine 3-4 : Optimisation
- Incluez l'historique dans vos prompts
- ChatGPT adapte les charges et volumes
- Suivez le `progression_plan` généré

### Semaine 5+ : Autonomie
- Créez vos templates personnalisés
- Variez les techniques d'intensification
- Progressez systématiquement

---

## 🔗 Intégration avec MyRep App

### Fonctionnalités Compatibles

✅ **Création manuelle de séances**
- Copiez les exercices du JSON dans l'app

✅ **Coach IA intégré**
- Génération automatique dans l'app
- Système d'abonnement (Gratuit: 5/mois, Premium: illimité)

✅ **Suivi des performances**
- Enregistrement automatique des charges, reps, RPE
- Historique consultable pour futures générations

✅ **Analytics avancés**
- Volume total, intensité moyenne, progression
- Graphiques de progression sur 4-12 semaines

---

## 📞 Support & Aide

### Documentation

| Question | Fichier |
|----------|---------|
| Comment utiliser ? | `GUIDE_UTILISATION_CHATGPT.md` |
| Format technique ? | `PROMPT_CHATGPT_COACHING.md` |
| Template vierge ? | `TEMPLATE_VIERGE.txt` |
| Exemple concret ? | `EXEMPLE_SEANCE_GENEREE.json` |
| Prompt rapide ? | `PROMPT_CHATGPT_RAPIDE.txt` |

### Ressources Externes

- **Valider JSON** : [jsonlint.com](https://jsonlint.com)
- **ChatGPT** : [chat.openai.com](https://chat.openai.com)
- **App MyRep** : [Ouvrir l'app]

---

## 🚀 Prochaines Étapes

1. ✅ **Lisez** le `GUIDE_UTILISATION_CHATGPT.md`
2. ✅ **Ouvrez** `TEMPLATE_VIERGE.txt`
3. ✅ **Remplissez** vos informations
4. ✅ **Générez** votre première séance avec ChatGPT
5. ✅ **Testez** dans l'app MyRep
6. ✅ **Ajustez** et progressez !

---

## 📝 Notes Importantes

- **Les charges suggérées sont des estimations** → Toujours commencer plus léger
- **Le RPE est subjectif** → Écoutez votre corps
- **La progression n'est pas linéaire** → Certaines semaines seront plus difficiles
- **La récupération est essentielle** → Respectez les repos et le sommeil
- **La technique prime** → Ne sacrifiez jamais la forme pour le poids

---

**Version:** 1.0
**Date:** 19/02/2026
**Compatibilité:** MyRep App v1.0+

**Bon entraînement ! 💪🏋️**
