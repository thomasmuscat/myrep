# 🎯 Changelog - Prompts ChatGPT v2.0

## 📅 Date : 19 Février 2026

---

## 🆕 Nouveautés Majeures

### 1. Liste Complète des Exercices Disponibles ✅

Le prompt inclut maintenant **tous les exercices disponibles dans l'application** organisés par groupe musculaire :

#### **PECTORAUX** (6 exercices)
- Développé couché
- Développé incliné
- Développé décliné
- Écarté avec haltères
- Dips
- Pompes

#### **DOS** (6 exercices)
- Traction
- Rowing barre
- Rowing haltère
- Tirage vertical
- Tirage horizontal
- Soulevé de terre

#### **ÉPAULES** (5 exercices)
- Développé militaire
- Élévation latérale
- Élévation frontale
- Oiseau
- Shrugs

#### **BRAS** (6 exercices)
- Curl biceps
- Curl marteau
- Curl incliné
- Extension triceps
- Kickback
- Barre au front

#### **JAMBES** (6 exercices)
- Squat
- Presse à cuisses
- Extension de jambes
- Curl de jambes
- Fentes
- Mollets debout

#### **ABDOMINAUX** (6 exercices)
- Crunch
- Relevé de jambes
- Planche
- Mountain climber
- Russian twist
- Gainage latéral

**Total : 35 exercices** disponibles

---

### 2. Techniques d'Intensification Complètes ⚡

Le prompt documente maintenant **toutes les 12 techniques d'entraînement** disponibles dans l'app :

| Technique | Description | Repos par défaut |
|-----------|-------------|------------------|
| **STANDARD** | Séries classiques | 90s |
| **SUPERSET** | 2 exercices enchaînés | 90s après bloc |
| **TRISET** | 3 exercices enchaînés | 120s après bloc |
| **GIANTSET** | 4+ exercices enchaînés | 180s après bloc |
| **DROPSET** | Réduction poids -20% | 120s entre séries |
| **RESTPAUSE** | Mini-pauses 15s | 120s entre séries |
| **PYRAMID** | Poids +10%, reps -2 | 90s |
| **REVERSE_PYRAMID** | Poids -10%, reps +2 | 90s |
| **CIRCUIT** | 3+ exercices avec 30s repos | 120s entre tours |
| **EMOM** | Every Minute On the Minute | 60s auto |
| **AMRAP** | As Many Reps As Possible | Variable |
| **TABATA** | 8 x (20s/10s) | 60s entre cycles |

---

### 3. Champ "technique" Obligatoire 🔧

**Avant (v1.0) :**
```json
{
  "name": "Développé couché",
  "sets": 4,
  "reps": "8",
  "weight_kg": 80
}
```

**Maintenant (v2.0) :**
```json
{
  "name": "Développé couché",
  "sets": 4,
  "reps": "8",
  "weight_kg": 80,
  "technique": "standard"  ← NOUVEAU CHAMP OBLIGATOIRE
}
```

---

### 4. Temps de Repos Contextuels ⏱️

Le prompt guide maintenant ChatGPT sur les temps de repos selon l'objectif :

| Objectif | Reps | Repos recommandé |
|----------|------|------------------|
| **Force maximale** | 1-6 | 180-300s |
| **Hypertrophie** | 8-12 | 60-120s |
| **Endurance** | 15+ | 30-60s |
| **Circuit/Cardio** | Variable | 20-30s |

---

### 5. Échelle RPE Clarifiée 📊

Le prompt définit précisément l'échelle RPE :

| RPE | Description | Reps en réserve |
|-----|-------------|-----------------|
| 6 | Modéré, peut parler | 4+ |
| 7 | Difficile | 3 |
| 8 | Très difficile | 2-3 |
| 9 | Extrême | 1 |
| 10 | Échec musculaire | 0 |

---

### 6. Exemples de Charges Réalistes 💪

Le prompt inclut des fourchettes de charges selon le niveau :

**Développé couché :**
- Débutant : 10-30kg
- Intermédiaire : 60-80kg
- Avancé : 80-120kg

**Squat :**
- Débutant : 40-60kg
- Intermédiaire : 80-120kg
- Avancé : 120-180kg

---

### 7. Validation des Noms d'Exercices ✅

**Nouvelle règle stricte :**

> ❌ **INTERDIT** : Inventer des noms d'exercices
> ✅ **OBLIGATOIRE** : Utiliser UNIQUEMENT les noms exacts de la liste

**Exemples de corrections :**
- ❌ "Développé couché barre" → ✅ "Développé couché"
- ❌ "Écartés poulie haute" → ✅ "Écarté avec haltères"
- ❌ "Extensions triceps poulie" → ✅ "Extension triceps"

---

## 📄 Fichiers Mis à Jour

### 1. `PROMPT_CHATGPT_RAPIDE.txt` (v2.0)

**Ajouts :**
- ✅ Section "EXERCICES DISPONIBLES DANS L'APP"
- ✅ Section "TECHNIQUES D'INTENSIFICATION"
- ✅ Section "TEMPS DE REPOS STANDARDS"
- ✅ Section "RPE détaillé"
- ✅ Règle "Noms d'exercices" stricte
- ✅ Règle "Techniques" avec exemples
- ✅ Exemples de charges par niveau

**Taille :**
- v1.0 : ~800 caractères
- v2.0 : ~3200 caractères (+300%)

### 2. `EXEMPLE_SEANCE_GENEREE.json` (v2.0)

**Modifications :**
- ✅ Ajout du champ `"technique": "standard"` sur tous les exercices
- ✅ Correction des noms d'exercices (exactitude)
- ✅ Exemple de technique `"dropset"` sur élévations latérales
- ✅ Notes enrichies avec explications techniques

### 3. `EXEMPLE_SEANCE_TECHNIQUES_AVANCEES.json` (NOUVEAU)

**Contenu :**
- ✅ Séance complète "Legs Day"
- ✅ Démonstration de 5 techniques différentes :
  - Pyramid (squat)
  - Dropset (presse)
  - Superset (extensions + curls)
  - Standard (fentes)
  - Rest-pause (mollets)
- ✅ Notes détaillées pour chaque technique
- ✅ Exemple de superset avec 2 exercices consécutifs

---

## 🎯 Bénéfices

### Pour l'Utilisateur

1. **Séances 100% compatibles** avec l'app (noms exacts)
2. **Techniques avancées** disponibles immédiatement
3. **Moins d'erreurs** grâce aux listes exhaustives
4. **Charges réalistes** selon le niveau réel
5. **Progression intelligente** avec les techniques d'intensification

### Pour ChatGPT

1. **Contraintes claires** = moins d'improvisation
2. **Liste fermée d'exercices** = pas d'invention
3. **Paramètres précis** = moins d'ambiguïté
4. **Exemples concrets** = meilleure compréhension
5. **Format strict** = JSON toujours valide

---

## 🔄 Migration v1.0 → v2.0

### Si vous avez des séances générées avec v1.0

**Étape 1 : Vérifier les noms d'exercices**
- Comparez avec la liste officielle
- Corrigez les noms si nécessaire

**Étape 2 : Ajouter le champ "technique"**
- Ajoutez `"technique": "standard"` sur tous les exercices
- Ou choisissez une technique avancée appropriée

**Étape 3 : Valider les charges**
- Vérifiez qu'elles correspondent à votre niveau
- Ajustez si nécessaire

### Exemple de migration

**Avant (v1.0) :**
```json
{
  "name": "Développé incliné haltères",
  "sets": 4,
  "reps": "10",
  "weight_kg": 28,
  "rpe": 7,
  "tempo": "2-0-3-0",
  "rest_seconds": 120,
  "notes": "..."
}
```

**Après (v2.0) :**
```json
{
  "name": "Développé incliné",  ← Nom corrigé
  "sets": 4,
  "reps": "10",
  "weight_kg": 28,
  "rpe": 7,
  "tempo": "2-0-3-0",
  "rest_seconds": 120,
  "technique": "standard",  ← Champ ajouté
  "notes": "..."
}
```

---

## 📚 Exemples d'Utilisation

### Exemple 1 : Séance Standard

```
PROFIL:
- Âge: 25 ans
- Niveau: intermediate
- Objectif: Hypertrophie

CONTRAINTES:
- Temps: 60 minutes
- Priorités: Pectoraux, Triceps
- Technique préférée: Standard
```

**Résultat :** Séance avec 5-6 exercices en technique standard, repos 90-120s, charges modérées.

---

### Exemple 2 : Séance Avancée avec Techniques

```
PROFIL:
- Âge: 30 ans
- Niveau: advanced
- Objectif: Hypertrophie maximale

CONTRAINTES:
- Temps: 75 minutes
- Priorités: Dos complet
- Techniques: Dropset, Superset, Rest-pause
```

**Résultat :** Séance avec techniques d'intensification variées, volume élevé, progression agressive.

---

### Exemple 3 : Séance Circuit Training

```
PROFIL:
- Âge: 28 ans
- Niveau: intermediate
- Objectif: Perte de poids + tonicité

CONTRAINTES:
- Temps: 45 minutes
- Format: Circuit training
- Repos minimal
```

**Résultat :** Circuit de 6-8 exercices, technique "circuit", repos 30s, haute densité.

---

## ⚠️ Points d'Attention

### 1. Superset/Triset/Giantset

Pour ces techniques, ChatGPT doit créer **plusieurs exercices consécutifs** avec la même technique :

```json
{
  "name": "Extension de jambes",
  "technique": "superset",
  "rest_seconds": 0  ← Pas de repos
},
{
  "name": "Curl de jambes",
  "technique": "superset",
  "rest_seconds": 90  ← Repos après le bloc complet
}
```

### 2. Dropset

Les notes doivent préciser le nombre de drops et la réduction de poids :

```json
{
  "name": "Presse à cuisses",
  "technique": "dropset",
  "notes": "Drop 1: 180kg, Drop 2: 140kg (-20%), Drop 3: 100kg (-20%)"
}
```

### 3. Rest-Pause

Les notes doivent préciser le nombre de mini-sets et les pauses :

```json
{
  "name": "Mollets debout",
  "technique": "restpause",
  "notes": "20 reps → repos 15s → 10-12 reps → repos 15s → 6-8 reps"
}
```

---

## 🚀 Prochaines Étapes

### v2.1 (Planifié)
- [ ] Ajout de variantes d'exercices (ex: "Développé couché prise serrée")
- [ ] Système de catégories d'exercices (push/pull/legs)
- [ ] Templates de séances pré-remplis

### v2.2 (Idées)
- [ ] Intégration des muscles primaires/secondaires dans le prompt
- [ ] Suggestions d'échauffement spécifique par groupe musculaire
- [ ] Validation automatique du JSON généré

---

## 📞 Support

Si vous rencontrez des problèmes avec les nouveaux prompts :

1. Vérifiez que vous utilisez bien `PROMPT_CHATGPT_RAPIDE.txt` v2.0
2. Consultez `EXEMPLE_SEANCE_GENEREE.json` pour le format
3. Consultez `EXEMPLE_SEANCE_TECHNIQUES_AVANCEES.json` pour les techniques
4. Validez votre JSON sur [jsonlint.com](https://jsonlint.com)

---

## 📝 Résumé des Changements

| Élément | v1.0 | v2.0 | Impact |
|---------|------|------|--------|
| Liste exercices | ❌ Non | ✅ 35 exercices | Noms exacts garantis |
| Techniques | ❌ Non | ✅ 12 techniques | Séances avancées possibles |
| Champ "technique" | ❌ Non | ✅ Obligatoire | Compatibilité app |
| Temps de repos | ⚠️ Vague | ✅ Précis par objectif | Séances optimisées |
| RPE | ⚠️ Basique | ✅ Détaillé | Meilleure prescription |
| Charges | ⚠️ Génériques | ✅ Par niveau | Charges réalistes |
| Validation noms | ❌ Non | ✅ Stricte | Zéro erreur |

---

**Version :** 2.0
**Date :** 19/02/2026
**Compatibilité :** MyRep App v1.0+
