-- Enable pgvector extension for storing and searching 768-dimensional embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- documents: one row per uploaded PDF, owned by a Supabase Auth user
CREATE TABLE IF NOT EXISTS documents (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    filename           TEXT NOT NULL,
    storage_path       TEXT NOT NULL,
    status             TEXT NOT NULL CHECK (status IN ('uploading', 'processing', 'ready', 'failed')),
    current_version_id UUID,  -- set after first successful processing; FK added below
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- document_versions: each upload or replacement creates a new version row
CREATE TABLE IF NOT EXISTS document_versions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id    UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    storage_path   TEXT NOT NULL,
    status         TEXT NOT NULL CHECK (status IN ('processing', 'ready', 'failed')),
    page_count     INTEGER,
    file_checksum  TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_id, version_number)
);

-- document_chunks: extracted text segments with their vector embeddings
CREATE TABLE IF NOT EXISTS document_chunks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id         UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    document_version_id UUID NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    chunk_index         INTEGER NOT NULL,
    page_number         INTEGER NOT NULL,
    content             TEXT NOT NULL,
    embedding           vector(768),  -- matches gemini-embedding-001 with outputDimensionality=768
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Deferred FK: documents.current_version_id → document_versions.id
-- Added after both tables exist; SET NULL on version delete keeps document intact
ALTER TABLE documents
    ADD CONSTRAINT fk_current_version
    FOREIGN KEY (current_version_id)
    REFERENCES document_versions(id)
    ON DELETE SET NULL;
