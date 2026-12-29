CREATE TABLE IF NOT EXISTS accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(40) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS exercises (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);
CREATE TABLE IF NOT EXISTS routines (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS owner_id BIGINT REFERENCES accounts(id);
ALTER TABLE routines ADD COLUMN IF NOT EXISTS owner_id BIGINT REFERENCES accounts(id);
CREATE TABLE IF NOT EXISTS routine_exercises (
    routine_id BIGINT NOT NULL REFERENCES routines(id),
    exercise_id BIGINT NOT NULL REFERENCES exercises(id),
    position INTEGER NOT NULL CHECK(position >= 1)
);
ALTER TABLE routine_exercises ADD COLUMN IF NOT EXISTS id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY;
CREATE UNIQUE INDEX IF NOT EXISTS routine_position ON routine_exercises(routine_id, position);
CREATE TABLE IF NOT EXISTS workouts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES accounts(id),
    started TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished TIMESTAMPTZ,
    revision INTEGER NOT NULL DEFAULT 0,
    snapshot JSONB NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS active_workout ON workouts(owner_id) WHERE finished IS NULL;
CREATE INDEX IF NOT EXISTS workout_history ON workouts(owner_id, finished DESC);

CREATE INDEX IF NOT EXISTS exercise_owner ON exercises(owner_id, id);
CREATE INDEX IF NOT EXISTS routine_owner ON routines(owner_id, id);

-- Only completed, confirmed sets contribute to progress. A side or dumbbell
-- measurement remains in its original unit even if a bar was entered earlier.
CREATE OR REPLACE VIEW journal_sets AS
SELECT w.owner_id, w.id AS workout_id, w.finished,
       (entry->>'exerciseId')::bigint AS exercise_id, entry->>'mode' AS mode,
       (lift->>'reps')::integer AS reps,
       CASE WHEN entry->>'mode'='bar'
            THEN 2 * (lift->>'weight')::numeric + (entry->>'bar')::numeric
            ELSE (lift->>'weight')::numeric END AS kg
FROM workouts w
CROSS JOIN LATERAL jsonb_array_elements(w.snapshot->'entries') AS entry
CROSS JOIN LATERAL jsonb_array_elements(entry->'sets') AS lift
WHERE w.finished IS NOT NULL AND lift->>'done'='true';
