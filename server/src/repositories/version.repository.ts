import { query } from '../config/database';
import type { DocumentVersion, VersionStatus } from '../types';

export async function createVersion(
  documentId: string,
  versionNumber: number,
  storagePath: string
): Promise<DocumentVersion> {
  const result = await query<DocumentVersion>(
    `INSERT INTO document_versions (document_id, version_number, storage_path, status)
     VALUES ($1, $2, $3, 'processing')
     RETURNING *`,
    [documentId, versionNumber, storagePath]
  );
  return result.rows[0];
}

export async function updateVersionStatus(
  versionId: string,
  status: VersionStatus,
  pageCount?: number
): Promise<void> {
  if (pageCount !== undefined) {
    await query(
      `UPDATE document_versions
       SET status = $1, page_count = $2
       WHERE id = $3`,
      [status, pageCount, versionId]
    );
  } else {
    await query(
      `UPDATE document_versions
       SET status = $1
       WHERE id = $2`,
      [status, versionId]
    );
  }
}

export async function getVersionById(versionId: string): Promise<DocumentVersion | null> {
  const result = await query<DocumentVersion>(
    `SELECT * FROM document_versions WHERE id = $1`,
    [versionId]
  );
  return result.rows[0] ?? null;
}

export async function getVersionsByDocument(documentId: string): Promise<DocumentVersion[]> {
  const result = await query<DocumentVersion>(
    `SELECT * FROM document_versions
     WHERE document_id = $1
     ORDER BY version_number ASC`,
    [documentId]
  );
  return result.rows;
}

export async function getNextVersionNumber(documentId: string): Promise<number> {
  const result = await query<{ max: string | null }>(
    `SELECT MAX(version_number) AS max FROM document_versions WHERE document_id = $1`,
    [documentId]
  );
  const current = result.rows[0]?.max;
  return current === null || current === undefined ? 1 : parseInt(current, 10) + 1;
}
