-- B-tree indexes for common lookup patterns
CREATE INDEX IF NOT EXISTS idx_documents_user    ON documents (user_id);
CREATE INDEX IF NOT EXISTS idx_versions_document ON document_versions (document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_document   ON document_chunks (document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_version    ON document_chunks (document_version_id);
CREATE INDEX IF NOT EXISTS idx_chunks_user       ON document_chunks (user_id);

-- ivfflat index for approximate nearest-neighbour cosine similarity search
-- Note: ivfflat is safe to create on an empty table; it will be used once rows exist
CREATE INDEX IF NOT EXISTS idx_chunks_embedding
    ON document_chunks USING ivfflat (embedding vector_cosine_ops);
