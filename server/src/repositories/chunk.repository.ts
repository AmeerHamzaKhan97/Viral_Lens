import { query } from '../config/database';
import type { ChunkInsert, SearchResult, SearchOptions } from '../types';

export async function createChunks(chunks: ChunkInsert[]): Promise<void> {
  if (chunks.length === 0) return;

  // Build a single multi-row INSERT for efficiency
  const values: unknown[] = [];
  const placeholders = chunks.map((chunk, i) => {
    const base = i * 7;
    values.push(
      chunk.document_id,
      chunk.document_version_id,
      chunk.user_id,
      chunk.chunk_index,
      chunk.page_number,
      chunk.content,
      JSON.stringify(chunk.embedding) // pgvector accepts JSON array cast to vector
    );
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}::vector)`;
  });

  await query(
    `INSERT INTO document_chunks
       (document_id, document_version_id, user_id, chunk_index, page_number, content, embedding)
     VALUES ${placeholders.join(', ')}`,
    values
  );
}

export async function searchSimilarChunks(
  embedding: number[],
  userId: string,
  options: SearchOptions = {}
): Promise<SearchResult[]> {
  const { documentIds, limit = 10 } = options;

  // documentIds filter: pass NULL to search all documents, or a UUID array to restrict
  const docIdsParam = documentIds && documentIds.length > 0 ? documentIds : null;

  const result = await query<{
    id: string;
    content: string;
    page_number: number;
    document_id: string;
    filename: string;
    distance: number;
  }>(
    `SELECT
       dc.id,
       dc.content,
       dc.page_number,
       dc.document_id,
       d.filename,
       (dc.embedding <=> $1::vector) AS distance
     FROM document_chunks dc
     JOIN documents d ON d.id = dc.document_id
     WHERE dc.user_id = $2
       AND dc.document_version_id = d.current_version_id
       AND ($3::uuid[] IS NULL OR dc.document_id = ANY($3::uuid[]))
     ORDER BY dc.embedding <=> $1::vector
     LIMIT $4`,
    [JSON.stringify(embedding), userId, docIdsParam, limit]
  );

  return result.rows.map((row) => ({
    id: row.id,
    content: row.content,
    pageNumber: row.page_number,
    documentId: row.document_id,
    documentName: row.filename,
    distance: row.distance,
  }));
}

export async function deleteChunksByVersion(versionId: string): Promise<void> {
  await query(
    `DELETE FROM document_chunks WHERE document_version_id = $1`,
    [versionId]
  );
}
