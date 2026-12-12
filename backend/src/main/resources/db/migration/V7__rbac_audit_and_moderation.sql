-- V7: RBAC Audit Logs & Content Moderation Columns (Non-destructive)

-- 1. Audit logs table for tracking administrative & moderation actions
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id BIGINT,
    actor_name VARCHAR(255),
    actor_role VARCHAR(30),
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(60) NOT NULL,
    target_id BIGINT,
    details TEXT,
    ip_address VARCHAR(64),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);

-- 2. Course moderation metadata columns
ALTER TABLE courses ADD COLUMN IF NOT EXISTS approved_by BIGINT;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- 3. Discussion moderation columns (hide/remove without editing author text)
ALTER TABLE discussion_posts ADD COLUMN IF NOT EXISTS hidden_by BIGINT;
ALTER TABLE discussion_posts ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMP;
ALTER TABLE discussion_posts ADD COLUMN IF NOT EXISTS moderation_reason VARCHAR(500);
ALTER TABLE discussion_posts ADD COLUMN IF NOT EXISTS report_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE discussion_comments ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE discussion_comments ADD COLUMN IF NOT EXISTS moderation_reason VARCHAR(500);
