-- Migration to make user_name nullable and synchronized with username
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'user_name'
    ) THEN
        UPDATE users SET user_name = COALESCE(user_name, username, email) WHERE user_name IS NULL;
        ALTER TABLE users ALTER COLUMN user_name DROP NOT NULL;
    END IF;
END$$;