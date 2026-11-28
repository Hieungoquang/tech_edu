-- V6: Thêm parent_id để hỗ trợ thư mục con (hierarchy)

ALTER TABLE documents ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES documents(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_documents_parent_id ON documents(parent_id);
