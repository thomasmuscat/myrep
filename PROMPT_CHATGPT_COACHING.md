# 🤖 Prompt ChatGPT pour Génération de Séances d'Entraînement

Ce document contient le prompt à utiliser avec ChatGPT pour générer des séances d'entraînement compatibles avec l'application MyRep.

---

## 📋 Prompt à Copier-Coller dans ChatGPT

```
Tu es un coach sportif expert en programmation d'entraînement personnalisé. Ta mission est de créer des séances d'entraînement complètes et scientifiquement fondées.

PROFIL UTILISATEUR:
- Âge: [ÂGE] ans
- Taille: [TAILLE]cm
- Poids: [POIDS]kg
- Niveau: [beginner/intermediate/advanced/expert]
- Objectif: [Force, Hypertrophie, Endurance, Perte de poids, etc.]
- Fréquence d'entraînement: [X]x/semaine
- Blessures/Contraintes: [À préciser ou "Aucune"]
- Matériel disponible: [Liste du matériel, ex: "Haltères, Barre, Banc, Poulie" ou "Complet"]

CONTRAINTES DE LA SÉANCE:
- Temps disponible: [X] minutes
- Priorités: [Ex: "Haut du corps", "Jambes", "Cardio", etc.]
- À éviter: [Ex: "Squat", "Exercices de genou", etc.]

HISTORIQUE RÉCENT (optionnel):
[Si disponible, ajouter les 3-5 dernières séances avec exercices, charges, volumes]
Exemple:
- Séance du 15/02: Développé couché 4x8 @ 80kg, Rowing 4x10 @ 60kg, etc.
- Séance du 13/02: Squat 5x5 @ 100kg, etc.

---

CONSIGNES STRICTES:

1. **Structure obligatoire de la séance:**
   - Échauffement spécifique (5-10 min)
   - 4 à 8 exercices principaux ordonnés logiquement
   - Ordre optimal: gros exercices poly-articulaires → exercices d'isolation
   - Alterner groupes musculaires antagonistes si possible

2. **Pour chaque exercice, tu DOIS fournir:**
   - Nom précis de l'exercice
   - Nombre de séries
   - Nombre de répétitions (peut être un nombre ou une plage comme "8-12")
   - Charge estimée en kg (basée sur le niveau et l'historique)
   - RPE (Rate of Perceived Exertion, échelle 1-10)
   - Tempo: format "X-X-X-X" (concentrique-pause haute-excentrique-pause basse)
     * Ex: "2-0-2-0" = 2sec montée, 0sec pause, 2sec descente, 0sec pause
     * Ex: "3-1-3-0" = 3sec montée, 1sec pause, 3sec descente
   - Temps de repos en secondes (60-180s selon l'intensité)
   - Notes techniques importantes

3. **Plan de progression:**
   - Explique comment progresser lors de la prochaine séance
   - Surcharge progressive: poids, reps, tempo, ou densité

4. **Notes du coach:**
   - Points clés de sécurité
   - Recommandations nutrition/récupération
   - Objectifs de la séance

---

FORMAT DE RÉPONSE OBLIGATOIRE (JSON uniquement):

Tu DOIS répondre UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.

{
  "session_name": "Nom descriptif de la séance (ex: 'Push Day - Force', 'Full Body Hypertrophie')",
  "estimated_duration_min": 60,
  "warmup": {
    "duration_min": 8,
    "exercises": [
      "5 min vélo léger",
      "2x10 rotations épaules",
      "2x10 push-ups",
      "1x15 bande élastique pull-apart"
    ]
  },
  "main_exercises": [
    {
      "name": "Développé couché barre",
      "sets": 4,
      "reps": "8",
      "weight_kg": 80,
      "rpe": 8,
      "tempo": "2-1-2-0",
      "rest_seconds": 180,
      "notes": "Descente contrôlée, barre au niveau des tétons, pieds bien ancrés"
    },
    {
      "name": "Développé incliné haltères",
      "sets": 3,
      "reps": "10-12",
      "weight_kg": 28,
      "rpe": 7,
      "tempo": "2-0-3-0",
      "rest_seconds": 120,
      "notes": "Angle 30°, amplitude complète, contracter en haut 1 seconde"
    },
    {
      "name": "Écartés poulie haute",
      "sets": 3,
      "reps": "15",
      "weight_kg": 15,
      "rpe": 8,
      "tempo": "2-1-3-1",
      "rest_seconds": 90,
      "notes": "Focus étirement et contraction, maintenir légère flexion coudes"
    },
    {
      "name": "Dips lestés",
      "sets": 3,
      "reps": "10",
      "weight_kg": 10,
      "rpe": 8,
      "tempo": "2-0-2-0",
      "rest_seconds": 120,
      "notes": "Buste légèrement penché en avant, descendre jusqu'à 90° de flexion"
    },
    {
      "name": "Extensions triceps poulie haute",
      "sets": 3,
      "reps": "12-15",
      "weight_kg": 25,
      "rpe": 7,
      "tempo": "2-1-2-1",
      "rest_seconds": 60,
      "notes": "Coudes fixes, extension complète en bas avec contraction"
    }
  ],
  "progression_plan": "Semaine prochaine: Si les 4 séries de développé couché passent à RPE 8, augmenter de 2.5kg. Pour les haltères inclinés, viser 12 reps sur toutes les séries avant d'augmenter la charge.",
  "coaching_notes": "Séance axée sur le développement de la force et de l'hypertrophie du haut du corps (push). Hydratation régulière entre les séries. Consommer 20-30g de protéines dans les 2h post-entraînement. Prévoir 48h de repos avant de solliciter à nouveau ces groupes musculaires."
}

---

EXEMPLES DE VARIATIONS DE TEMPO:

- "1-0-1-0" : Tempo explosif (force, puissance)
- "2-0-2-0" : Tempo standard (force, hypertrophie)
- "3-1-3-0" : Tempo contrôlé (hypertrophie, technique)
- "2-0-4-0" : Tempo avec phase excentrique lente (hypertrophie, contrôle)
- "1-1-3-1" : Tempo avec pauses (connexion esprit-muscle)

EXEMPLES D'EXERCICES CLASSÉS PAR CATÉGORIE:

**Pectoraux:**
- Développé couché barre/haltères
- Développé incliné/décliné
- Écartés haltères/poulie
- Dips

**Dos:**
- Tractions
- Rowing barre/haltères
- Tirage vertical/horizontal
- Pull-over

**Épaules:**
- Développé militaire
- Élévations latérales/frontales
- Oiseau
- Face pull

**Jambes:**
- Squat barre/haltères
- Presse à cuisses
- Fentes/Bulgarian split squat
- Leg curl/extension
- Soulevé de terre roumain

**Bras:**
- Curl barre/haltères
- Extensions triceps
- Curl marteau
- Dips prise serrée

Maintenant, génère une séance complète en JSON selon les informations du profil utilisateur ci-dessus.
```

---

## 🎯 Comment Utiliser ce Prompt

### Étape 1: Remplir les Informations
Remplacez les valeurs entre crochets `[...]` avec les données de votre profil:
- `[ÂGE]` → ex: 25
- `[TAILLE]` → ex: 175
- `[POIDS]` → ex: 75
- `[NIVEAU]` → beginner, intermediate, advanced, ou expert
- etc.

### Étape 2: Copier-Coller dans ChatGPT
Copiez le prompt complet (après avoir rempli les infos) et collez-le dans ChatGPT.

### Étape 3: Récupérer le JSON
ChatGPT va générer un JSON conforme au format attendu par l'application.

### Étape 4: Enregistrer dans l'Application
1. Copiez le JSON généré
2. Dans l'app MyRep, allez sur l'écran "Coach IA"
3. Collez la réponse ou utilisez-la pour créer une séance manuellement

---

## 📝 Exemples de Demandes

### Exemple 1: Séance Full Body Débutant
```
PROFIL UTILISATEUR:
- Âge: 22 ans
- Taille: 170cm
- Poids: 68kg
- Niveau: beginner
- Objectif: Perte de poids et tonification
- Fréquence d'entraînement: 3x/semaine
- Blessures/Contraintes: Aucune
- Matériel disponible: Complet

CONTRAINTES DE LA SÉANCE:
- Temps disponible: 45 minutes
- Priorités: Full body, brûler des calories
- À éviter: Aucun
```

### Exemple 2: Séance Jambes Avancée
```
PROFIL UTILISATEUR:
- Âge: 28 ans
- Taille: 182cm
- Poids: 85kg
- Niveau: advanced
- Objectif: Hypertrophie jambes
- Fréquence d'entraînement: 5x/semaine
- Blessures/Contraintes: Légère douleur genou gauche (éviter mouvements balistiques)
- Matériel disponible: Barre, Haltères, Presse, Poulie

CONTRAINTES DE LA SÉANCE:
- Temps disponible: 75 minutes
- Priorités: Quadriceps, Fessiers
- À éviter: Jump squat, Box jump

HISTORIQUE RÉCENT:
- Séance du 15/02: Squat 5x5 @ 120kg, Presse 4x12 @ 180kg, Leg curl 4x12 @ 50kg
- Séance du 12/02: Soulevé de terre 5x3 @ 150kg, RDL 3x10 @ 100kg
```

---

## ⚙️ Format JSON Attendu par l'Application

L'application MyRep attend **exactement** ce format:

```typescript
{
  "session_name": string,              // Nom de la séance
  "estimated_duration_min": number,    // Durée estimée en minutes
  "warmup": {
    "duration_min": number,            // Durée échauffement
    "exercises": string[]              // Liste exercices échauffement
  },
  "main_exercises": [
    {
      "name": string,                  // Nom exercice
      "sets": number,                  // Nombre de séries
      "reps": number | string,         // Reps (ex: 10 ou "8-12")
      "weight_kg": number,             // Charge en kg
      "rpe": number,                   // RPE 1-10
      "tempo": string,                 // Format "X-X-X-X"
      "rest_seconds": number,          // Repos en secondes
      "notes": string                  // Notes techniques
    }
  ],
  "progression_plan": string,          // Plan de progression
  "coaching_notes": string             // Notes du coach
}
```

---

## ✅ Validation du JSON

Avant d'utiliser le JSON dans l'app, vérifiez:

1. ✅ Le JSON est valide (pas d'erreur de syntaxe)
2. ✅ Tous les champs obligatoires sont présents
3. ✅ Les valeurs numériques sont bien des nombres (pas de guillemets)
4. ✅ Le tempo est au format "X-X-X-X"
5. ✅ Le RPE est entre 1 et 10
6. ✅ Les charges sont réalistes pour le niveau de l'utilisateur

---

## 🔧 Personnalisation Avancée

### Ajouter des Techniques d'Intensification

Vous pouvez demander à ChatGPT d'inclure des techniques comme:
- Drop sets
- Rest-pause
- Super sets
- Tempo négatif
- Clusters

Exemple:
```
Ajoute une série de drop set sur le dernier exercice de pectoraux
```

### Adapter pour des Objectifs Spécifiques

**Force maximale:**
```
Focus sur 3-6 reps, RPE 8-9, repos 3-5 min, exercices poly-articulaires
```

**Hypertrophie:**
```
Focus sur 8-15 reps, RPE 7-9, repos 60-120s, tempo contrôlé
```

**Endurance musculaire:**
```
Focus sur 15-25 reps, RPE 6-8, repos 30-60s, circuits possibles
```

---

## 📱 Intégration Future

Ce prompt est conçu pour être compatible avec:
- ✅ Génération manuelle via ChatGPT (actuellement)
- ✅ API OpenAI intégrée dans l'app (futur)
- ✅ Fonctionnalité Coach IA de l'app (déjà implémentée)

---

## 🎓 Conseils d'Utilisation

1. **Soyez précis** sur votre profil et vos contraintes
2. **Mentionnez vos charges habituelles** pour des recommandations réalistes
3. **Indiquez vos blessures** pour éviter les exercices à risque
4. **Testez les charges suggérées** et ajustez si nécessaire
5. **Suivez le plan de progression** pour des résultats optimaux

---

## ❓ FAQ

**Q: Les charges suggérées sont trop lourdes/légères ?**
R: Ajustez-les manuellement. Les estimations sont basées sur les moyennes par niveau.

**Q: Puis-je modifier la séance générée ?**
R: Oui ! Utilisez la séance comme base et adaptez selon vos sensations.

**Q: Comment tester si le JSON est valide ?**
R: Copiez-le sur jsonlint.com pour vérifier la syntaxe.

**Q: Combien de séances puis-je générer ?**
R: Avec le plan gratuit: 5/mois. Premium: 100/mois. Pro: illimité.

---

## 📞 Support

Pour toute question sur l'utilisation de ce prompt ou l'intégration avec l'application MyRep, consultez la documentation de l'app ou contactez le support.

**Version:** 1.0
**Dernière mise à jour:** 19/02/2026
