// Extend Express Request to carry the authenticated user's ID,
// set by auth.middleware after verifying the Supabase JWT.
declare global {
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

// ── Document ──────────────────────────────────────────────────────────────────

export type DocumentStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export interface Document {
  id: string;
  user_id: string;
  filename: string;
  storage_path: string;
  status: DocumentStatus;
  current_version_id: string | null;
  created_at: string;
  updated_at: string;
}

// ── Document Version ──────────────────────────────────────────────────────────

export type VersionStatus = 'processing' | 'ready' | 'failed';

export interface DocumentVersion {
  id: string;
  document_id: string;
  version_number: number;
  storage_path: string;
  status: VersionStatus;
  page_count: number | null;
  file_checksum: string | null;
  created_at: string;
}

// ── Document Chunk ────────────────────────────────────────────────────────────

export interface DocumentChunk {
  id: string;
  document_id: string;
  document_version_id: string;
  user_id: string;
  chunk_index: number;
  page_number: number;
  content: string;
  embedding: number[] | null;
  created_at: string;
}

// Input type for batch chunk inserts (embedding is required at insert time)
export interface ChunkInsert {
  document_id: string;
  document_version_id: string;
  user_id: string;
  chunk_index: number;
  page_number: number;
  content: string;
  embedding: number[]; // 3072 dimensions — gemini-embedding-001 / gemini-embedding-2
}

// ── Vector Search ─────────────────────────────────────────────────────────────

export interface SearchResult {
  id: string;
  content: string;
  pageNumber: number;
  documentId: string;
  documentName: string;
  distance: number;
}

export interface SearchOptions {
  documentIds?: string[];
  limit?: number;
}
