import { query } from '../config/database';
import type { Document, DocumentStatus } from '../types';

export async function createDocument(
  userId: string,
  filename: string,
  storagePath: string
): Promise<Document> {
  const result = await query<Document>(
    `INSERT INTO documents (user_id, filename, storage_path, status)
     VALUES ($1, $2, $3, 'uploading')
     RETURNING *`,
    [userId, filename, storagePath]
  );
  return result.rows[0];
}

export async function getDocumentsByUser(userId: string): Promise<Document[]> {
  const result = await query<Document>(
    `SELECT * FROM documents
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return result.rows;
}

// Returns null if the document does not exist or belongs to a different user
export async function getDocumentById(
  documentId: string,
  userId: string
): Promise<Document | null> {
  const result = await query<Document>(
    `SELECT * FROM documents
     WHERE id = $1 AND user_id = $2`,
    [documentId, userId]
  );
  return result.rows[0] ?? null;
}

export async function updateDocumentStatus(
  documentId: string,
  status: DocumentStatus
): Promise<void> {
  await query(
    `UPDATE documents
     SET status = $1, updated_at = NOW()
     WHERE id = $2`,
    [status, documentId]
  );
}

export async function setCurrentVersion(
  documentId: string,
  versionId: string
): Promise<void> {
  await query(
    `UPDATE documents
     SET current_version_id = $1, updated_at = NOW()
     WHERE id = $2`,
    [versionId, documentId]
  );
}

export async function deleteDocument(
  documentId: string,
  userId: string
): Promise<boolean> {
  const result = await query(
    `DELETE FROM documents
     WHERE id = $1 AND user_id = $2`,
    [documentId, userId]
  );
  return (result.rowCount ?? 0) > 0;
}
