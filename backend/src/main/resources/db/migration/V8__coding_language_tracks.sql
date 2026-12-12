-- V8: Language-separated Coding Practice Tracks (Python & Java)

-- 1. Optional language scoping on coding_topics (NULL = general topic usable by either track; 'python' / 'java' = language-specific)
ALTER TABLE coding_topics ADD COLUMN IF NOT EXISTS language_code VARCHAR(30);

-- 2. Scope coding_progress strictly by (user_id, problem_id, language_code)
ALTER TABLE coding_progress ADD COLUMN IF NOT EXISTS language_code VARCHAR(30) NOT NULL DEFAULT 'python';

UPDATE coding_progress
SET language_code = LOWER(COALESCE(NULLIF(TRIM(solved_language_code), ''), 'python'))
WHERE language_code IS NULL OR language_code = '';

DO $$
DECLARE
    con_name text;
BEGIN
    SELECT tc.constraint_name INTO con_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu
      ON tc.constraint_name = ccu.constraint_name
    WHERE tc.table_name = 'coding_progress'
      AND tc.constraint_type = 'UNIQUE'
    GROUP BY tc.constraint_name
    HAVING COUNT(*) = 2
       AND BOOL_AND(ccu.column_name IN ('user_id', 'problem_id'));

    IF con_name IS NOT NULL THEN
        EXECUTE 'ALTER TABLE coding_progress DROP CONSTRAINT ' || quote_ident(con_name);
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_coding_progress_user_problem_lang
    ON coding_progress (user_id, problem_id, language_code);
