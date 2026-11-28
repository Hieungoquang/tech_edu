-- Flyway migration: ensure 'username' column has non-null values
-- Backup rows where 'username' is NULL
CREATE TABLE IF NOT EXISTS users_null_username_backup AS
SELECT * FROM users WHERE username IS NULL;

-- If there is a legacy 'user_name' column, copy values to 'username'
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'user_name'
    ) THEN
        UPDATE users SET username = COALESCE(username, user_name, email, ('user_' || extract(epoch from now())::bigint::text))
        WHERE username IS NULL OR username = '';
    ELSE
        UPDATE users SET username = COALESCE(username, email, ('user_' || extract(epoch from now())::bigint::text))
        WHERE username IS NULL OR username = '';
    END IF;
END$$;

-- Safety: Ensure no NULL remains (set fallback)
UPDATE users
SET username = ('user_' || extract(epoch from now())::bigint::text)
WHERE username IS NULL OR username = '';
