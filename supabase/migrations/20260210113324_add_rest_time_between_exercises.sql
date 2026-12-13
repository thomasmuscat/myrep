/*
  # Add rest time between exercises field

  1. Changes
    - Add `rest_time_between_exercises` column to `workouts` table
      - Default value: 90 seconds
      - This allows users to configure different rest times between exercises vs between sets

  2. Notes
    - This column is optional (nullable) to maintain backwards compatibility
    - Default value of 90 seconds provides a reasonable rest time between exercises
*/

-- Add rest_time_between_exercises column to workouts table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workouts' AND column_name = 'rest_time_between_exercises'
  ) THEN
    ALTER TABLE workouts ADD COLUMN rest_time_between_exercises integer DEFAULT 90;
  END IF;
END $$;
