-- Flyway migration: backup and fix NULL user_name values
-- 1) create a backup table for rows that have NULL user_name
-- 2) update users to set user_name = email or a fallback username

-- Create backup (only once)
CREATE TABLE IF NOT EXISTS users_null_user_name_backup AS
SELECT * FROM users WHERE user_name IS NULL;

-- Update NULL user_name rows
UPDATE users
SET user_name = COALESCE(email, 'user_' || extract(epoch from now())::bigint::text)
WHERE user_name IS NULL;
