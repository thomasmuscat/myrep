/*
  # Tempo cible par exercice

  Ajoute `exercises.tempo` (texte « excentrique-pause-concentrique-pause », ex. « 3-1-1-0 »).
  Colonne nullable sans valeur par défaut : aucun impact sur les séances existantes.
  Le tempo réellement mesuré est stocké série par série dans `workout_history.exercises`
  (champ `performed_sets[].sensor`, jsonb) : aucune autre modification de schéma n'est nécessaire.
*/
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS tempo text;
