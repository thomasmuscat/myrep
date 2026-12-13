# ⚡ Quick Start - Génération de Séances v2.0

## 🎯 En 3 Étapes

### 1️⃣ Ouvre le Prompt
Fichier : `PROMPT_CHATGPT_RAPIDE.txt`

### 2️⃣ Remplis tes Infos

**Remplace les `[...]` par tes vraies valeurs :**

```
PROFIL:
- Âge: 28 ans  ← Change le nombre
- Taille: 175cm, Poids: 75kg  ← Change les valeurs
- Niveau: intermediate  ← beginner/intermediate/advanced/expert
- Objectif: Hypertrophie  ← Ton objectif réel
- Fréquence: 4x/semaine  ← Nombre de séances par semaine
- Matériel: Complet  ← "Complet" ou liste ton matériel

CONTRAINTES:
- Temps: 60 minutes  ← Durée souhaitée
- Priorités: Pectoraux, Épaules  ← Muscles à travailler
- À éviter: Aucun  ← Exercices/mouvements à éviter
```

### 3️⃣ Colle dans ChatGPT
Copie **TOUT** le contenu du fichier (avec tes infos) → Colle dans ChatGPT → Obtiens ton JSON

---

## 📋 Les 35 Exercices Disponibles

### PECTORAUX (6)
Développé couché • Développé incliné • Développé décliné • Écarté avec haltères • Dips • Pompes

### DOS (6)
Traction • Rowing barre • Rowing haltère • Tirage vertical • Tirage horizontal • Soulevé de terre

### ÉPAULES (5)
Développé militaire • Élévation latérale • Élévation frontale • Oiseau • Shrugs

### BRAS (6)
Curl biceps • Curl marteau • Curl incliné • Extension triceps • Kickback • Barre au front

### JAMBES (6)
Squat • Presse à cuisses • Extension de jambes • Curl de jambes • Fentes • Mollets debout

### ABDOMINAUX (6)
Crunch • Relevé de jambes • Planche • Mountain climber • Russian twist • Gainage latéral

---

## ⚙️ Les 12 Techniques

| Nom | Code | Usage |
|-----|------|-------|
| Standard | `"standard"` | Séries classiques |
| Superset | `"superset"` | 2 exercices enchaînés |
| Triset | `"triset"` | 3 exercices enchaînés |
| Giantset | `"giantset"` | 4+ exercices enchaînés |
| Dropset | `"dropset"` | Réduction du poids |
| Rest-pause | `"restpause"` | Mini-pauses 15s |
| Pyramide | `"pyramid"` | Poids ↑ / Reps ↓ |
| Pyramide inversée | `"reverse_pyramid"` | Poids ↓ / Reps ↑ |
| Circuit | `"circuit"` | Enchaînement 30s repos |
| EMOM | `"emom"` | Every Minute On Minute |
| AMRAP | `"amrap"` | Max reps en X temps |
| Tabata | `"tabata"` | 20s/10s x 8 |

---

## ✅ Format JSON Attendu

```json
{
  "session_name": "Push Day - Hypertrophie",
  "estimated_duration_min": 60,
  "warmup": {
    "duration_min": 8,
    "exercises": ["5 min cardio", "2x10 rotations épaules"]
  },
  "main_exercises": [
    {
      "name": "Développé couché",
      "sets": 4,
      "reps": "8",
      "weight_kg": 80,
      "rpe": 8,
      "tempo": "2-1-2-0",
      "rest_seconds": 120,
      "technique": "standard",
      "notes": "Instructions..."
    }
  ],
  "progression_plan": "...",
  "coaching_notes": "..."
}
```

---

## 🔑 Points Clés v2.0

### ✅ À FAIRE
- Utiliser les **noms exacts** d'exercices
- Ajouter le champ `"technique"` sur TOUS les exercices
- Valider le JSON sur jsonlint.com
- Ajuster les charges selon ton niveau réel

### ❌ À ÉVITER
- Inventer des noms d'exercices
- Oublier le champ `"technique"`
- Mettre des charges irréalistes
- Copier sans personnaliser

---

## 📚 Ressources

| Besoin | Fichier |
|--------|---------|
| Prompt rapide | `PROMPT_CHATGPT_RAPIDE.txt` |
| Exemple standard | `EXEMPLE_SEANCE_GENEREE.json` |
| Exemple avancé | `EXEMPLE_SEANCE_TECHNIQUES_AVANCEES.json` |
| Guide complet | `GUIDE_UTILISATION_CHATGPT.md` |
| Nouveautés v2.0 | `CHANGELOG_PROMPTS_V2.md` |

---

## 🎓 Exemples Express

### Séance Pectoraux Basic
```
Priorités: Pectoraux
Temps: 50 min
Technique: Standard uniquement
```

### Séance Jambes Avancée
```
Priorités: Jambes
Temps: 75 min
Techniques: Pyramid, Dropset, Superset
```

### Circuit Full Body
```
Format: Circuit training
Temps: 45 min
Technique: Circuit
```

---

## ⚡ Raccourcis

**Valider JSON :** jsonlint.com
**ChatGPT :** chat.openai.com
**Support :** Voir `README_GENERATION_SEANCES.md`

---

**Version :** 2.0
**Date :** 19/02/2026
**Temps de lecture :** 2 min
