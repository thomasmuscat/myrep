# 📝 Comment Remplir le Prompt ChatGPT

## 🎯 Objectif

Tu vas ouvrir le fichier `PROMPT_CHATGPT_RAPIDE.txt` et **remplacer les valeurs entre crochets `[...]`** par tes vraies informations.

---

## 📋 Étapes Simples

### 1. Ouvre le Fichier
Ouvre `PROMPT_CHATGPT_RAPIDE.txt` dans un éditeur de texte.

### 2. Trouve les Sections à Remplir

Tu verras ces sections avec des `[...]` à remplacer :

```
PROFIL:
- Âge: [ÂGE] ans
- Taille: [TAILLE]cm, Poids: [POIDS]kg
- Niveau: [beginner/intermediate/advanced/expert]
- Objectif: [Objectif]
- Fréquence: [X]x/semaine
- Matériel: [Liste ou "Complet"]

CONTRAINTES:
- Temps: [X] minutes
- Priorités: [...]
- À éviter: [...]

HISTORIQUE (optionnel):
[Dernières séances]
```

### 3. Remplace par Tes Valeurs

**EXEMPLE CONCRET :**

#### AVANT (dans le fichier)
```
PROFIL:
- Âge: [ÂGE] ans
- Taille: [TAILLE]cm, Poids: [POIDS]kg
- Niveau: [beginner/intermediate/advanced/expert]
- Objectif: [Objectif]
- Fréquence: [X]x/semaine
- Matériel: [Liste ou "Complet"]

CONTRAINTES:
- Temps: [X] minutes
- Priorités: [...]
- À éviter: [...]
```

#### APRÈS (ce que TU dois écrire)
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
- Priorités: Pectoraux, Épaules
- À éviter: Aucun
```

---

## 📝 Guide Champ par Champ

### Section PROFIL

| Champ | À Remplacer | Exemples |
|-------|-------------|----------|
| **Âge** | `[ÂGE]` | `28`, `35`, `42` |
| **Taille** | `[TAILLE]` | `175`, `180`, `165` |
| **Poids** | `[POIDS]` | `75`, `68`, `90` |
| **Niveau** | `[beginner/intermediate/advanced/expert]` | `beginner` ou `intermediate` ou `advanced` ou `expert` |
| **Objectif** | `[Objectif]` | `Hypertrophie`, `Force`, `Perte de poids`, `Endurance` |
| **Fréquence** | `[X]x/semaine` | `3x/semaine`, `4x/semaine`, `5x/semaine` |
| **Matériel** | `[Liste ou "Complet"]` | `Complet` ou `Haltères, Banc, Barre` |

### Section CONTRAINTES

| Champ | À Remplacer | Exemples |
|-------|-------------|----------|
| **Temps** | `[X] minutes` | `45 minutes`, `60 minutes`, `90 minutes` |
| **Priorités** | `[...]` | `Pectoraux, Épaules`, `Jambes`, `Dos, Biceps` |
| **À éviter** | `[...]` | `Aucun`, `Squat`, `Exercices dos (blessure)` |

### Section HISTORIQUE (optionnel)

| Champ | À Remplacer | Exemples |
|-------|-------------|----------|
| **Dernières séances** | `[Dernières séances]` | `Lundi: Push Day 7 exercices` ou laisse vide si première fois |

---

## ✅ Exemples Complets

### Exemple 1 : Débutant Hypertrophie

```
PROFIL:
- Âge: 25 ans
- Taille: 170cm, Poids: 68kg
- Niveau: beginner
- Objectif: Hypertrophie
- Fréquence: 3x/semaine
- Matériel: Complet

CONTRAINTES:
- Temps: 50 minutes
- Priorités: Full body
- À éviter: Aucun

HISTORIQUE (optionnel):
Première séance
```

### Exemple 2 : Avancé Force

```
PROFIL:
- Âge: 32 ans
- Taille: 182cm, Poids: 88kg
- Niveau: advanced
- Objectif: Force maximale
- Fréquence: 5x/semaine
- Matériel: Complet

CONTRAINTES:
- Temps: 90 minutes
- Priorités: Squat, Développé couché
- À éviter: Exercices explosifs (fatigue centrale)

HISTORIQUE (optionnel):
Lundi: Squat 5x5 à 140kg
Mercredi: Développé couché 5x5 à 100kg
```

### Exemple 3 : Intermédiaire Perte de Poids

```
PROFIL:
- Âge: 35 ans
- Taille: 168cm, Poids: 82kg
- Niveau: intermediate
- Objectif: Perte de poids et tonicité
- Fréquence: 4x/semaine
- Matériel: Haltères, banc, barre

CONTRAINTES:
- Temps: 45 minutes
- Priorités: Circuit training haute intensité
- À éviter: Exercices genoux (douleur)

HISTORIQUE (optionnel):
Dernière séance: Circuit 6 exercices x 3 tours
```

---

## 🎯 Après Avoir Rempli

### Étape 4 : Copie TOUT le Contenu
Une fois rempli, sélectionne **TOUT** le contenu du fichier (Ctrl+A ou Cmd+A).

### Étape 5 : Colle dans ChatGPT
Va sur https://chat.openai.com et colle le contenu complet.

### Étape 6 : Obtiens ton JSON
ChatGPT va te répondre avec un JSON structuré que tu peux copier.

### Étape 7 : Utilise dans l'App
Copie le JSON et utilise-le dans MyRep.

---

## ⚠️ Erreurs Fréquentes

### ❌ Erreur 1 : Oublier de Remplacer les `[...]`
```
PROFIL:
- Âge: [ÂGE] ans  ← ERREUR : pas remplacé !
```

### ✅ Correct :
```
PROFIL:
- Âge: 28 ans  ← CORRECT
```

---

### ❌ Erreur 2 : Mauvais Format de Niveau
```
PROFIL:
- Niveau: moyen  ← ERREUR : valeur invalide !
```

### ✅ Correct :
```
PROFIL:
- Niveau: intermediate  ← CORRECT (beginner/intermediate/advanced/expert)
```

---

### ❌ Erreur 3 : Copier Seulement une Partie
Tu dois copier **TOUT** le fichier, pas juste le PROFIL.

### ✅ Correct :
Copie du début (`Tu es un coach...`) jusqu'à la fin (`MAINTENANT, GÉNÈRE LA SÉANCE !`)

---

## 💡 Conseils

### Pour le Niveau
- **beginner** : Moins de 6 mois d'entraînement régulier
- **intermediate** : 6 mois à 2 ans d'expérience
- **advanced** : 2 à 5 ans d'entraînement sérieux
- **expert** : Plus de 5 ans, compétiteur ou très expérimenté

### Pour l'Objectif
Sois spécifique :
- ✅ "Hypertrophie pectoraux"
- ✅ "Force sur les 3 mouvements (squat, bench, deadlift)"
- ✅ "Perte de poids et définition musculaire"
- ❌ "Me muscler" (trop vague)

### Pour les Priorités
Liste les groupes musculaires ou les exercices :
- ✅ "Pectoraux, Épaules, Triceps"
- ✅ "Jambes complètes"
- ✅ "Développé couché et variations"

### Pour "À éviter"
Sois précis si tu as des limitations :
- ✅ "Développé nuque (douleur épaule)"
- ✅ "Squat complet (mobilité limitée)"
- ✅ "Aucun" si pas de limitation

---

## 🎬 Résumé Visuel

```
1. Ouvre PROMPT_CHATGPT_RAPIDE.txt
   ↓
2. Trouve les [...]
   ↓
3. Remplace par tes valeurs
   ↓
4. Copie TOUT (Ctrl+A)
   ↓
5. Colle dans ChatGPT
   ↓
6. Récupère le JSON
   ↓
7. Utilise dans l'app
```

---

## 📞 Besoin d'Aide ?

- Tu ne sais pas ton niveau ? Commence par `beginner` ou `intermediate`
- Tu ne sais pas quoi mettre dans Priorités ? Mets le groupe musculaire que tu veux travailler aujourd'hui
- Pas d'historique ? Écris simplement "Aucun" ou laisse vide

---

**Version :** 2.0
**Date :** 19/02/2026
**Temps de lecture :** 5 min
