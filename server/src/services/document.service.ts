import * as documentRepository from '../repositories/document.repository';
import * as versionRepository from '../repositories/version.repository';
import * as chunkRepository from '../repositories/chunk.repository';
import * as storageService from './storage.service';
import * as pdfService from './pdf.service';
import * as chunkingService from './chunking.service';
import * as embeddingService from './embedding.service';
import { validatePdfBuffer } from '../utils/fileValidation';
import type { Document, ChunkInsert } from '../types';

export interface InitiateUploadResult {
  documentId: string;
  uploadUrl: string;
  storagePath: string;
}

export async function initiateUpload(
  userId: string,
  filename: string
): Promise<InitiateUploadResult> {
  const document = await documentRepository.createDocument(userId, filename, '');

  const { signedUrl, storagePath } = await storageService.generateUploadUrl(
    userId,
    document.id,
    filename
  );

  await documentRepository.updateDocumentStatus(document.id, 'uploading');

  const { query } = await import('../config/database');
  await query(
    `UPDATE documents SET storage_path = $1 WHERE id = $2`,
    [storagePath, document.id]
  );

  return { documentId: document.id, uploadUrl: signedUrl, storagePath };
}

export async function listDocuments(userId: string): Promise<Document[]> {
  return documentRepository.getDocumentsByUser(userId);
}

export async function getDocument(
  documentId: string,
  userId: string
): Promise<Document | null> {
  return documentRepository.getDocumentById(documentId, userId);
}

export async function deleteDocument(
  documentId: string,
  userId: string
): Promise<void> {
  const document = await documentRepository.getDocumentById(documentId, userId);
  if (!document) {
    throw new Error('NOT_FOUND');
  }

  // Collect all storage paths — document record + all version files
  const versions = await versionRepository.getVersionsByDocument(documentId);
  const storagePaths = [
    document.storage_path,
    ...versions.map((v) => v.storage_path),
  ].filter((p) => p.length > 0);

  // Delete storage files — log failures, do not abort
  for (const filePath of storagePaths) {
    await storageService.deleteFile(filePath);
  }

  // Delete document record — cascade removes versions and chunks
  const deleted = await documentRepository.deleteDocument(documentId, userId);
  if (!deleted) {
    throw new Error('NOT_FOUND');
  }
}

export interface ReplaceResult {
  uploadUrl: string;
  versionId: string;
  storagePath: string;
}

export async function replaceDocument(
  documentId: string,
  userId: string,
  filename: string
): Promise<ReplaceResult> {
  const document = await documentRepository.getDocumentById(documentId, userId);
  if (!document) {
    throw new Error('NOT_FOUND');
  }

  const nextVersion = await versionRepository.getNextVersionNumber(documentId);
  const { signedUrl, storagePath } = await storageService.generateUploadUrl(
    userId,
    documentId,
    filename
  );

  const version = await versionRepository.createVersion(
    documentId,
    nextVersion,
    storagePath
  );

  return { uploadUrl: signedUrl, versionId: version.id, storagePath };
}

export async function processNewVersion(
  documentId: string,
  versionId: string,
  userId: string
): Promise<void> {
  const document = await documentRepository.getDocumentById(documentId, userId);
  if (!document) throw new Error('NOT_FOUND');

  const version = await versionRepository.getVersionById(versionId);
  if (!version || version.document_id !== documentId) throw new Error('NOT_FOUND');

  const previousVersionId = document.current_version_id;

  try {
    const buffer = await storageService.downloadFile(version.storage_path);
    validatePdfBuffer(buffer, document.filename);
    const { pages, totalPages } = await pdfService.extractText(buffer);
    const chunks = chunkingService.chunkPages(pages);

    const contents = chunks.map((c) => c.content);
    const embeddings = await embeddingService.generateEmbeddings(contents);

    const chunkInserts: ChunkInsert[] = chunks.map((chunk, i) => ({
      document_id: documentId,
      document_version_id: version.id,
      user_id: userId,
      chunk_index: chunk.chunkIndex,
      page_number: chunk.pageNumber,
      content: chunk.content,
      embedding: embeddings[i],
    }));

    await chunkRepository.createChunks(chunkInserts);
    await versionRepository.updateVersionStatus(version.id, 'ready', totalPages);

    // Atomically activate new version
    await documentRepository.setCurrentVersion(documentId, version.id);
    await documentRepository.updateDocumentStatus(documentId, 'ready');

    // Clean up old version chunks and storage file
    if (previousVersionId && previousVersionId !== version.id) {
      const prevVersion = await versionRepository.getVersionById(previousVersionId);
      await chunkRepository.deleteChunksByVersion(previousVersionId);
      if (prevVersion) {
        await storageService.deleteFile(prevVersion.storage_path);
      }
    }
  } catch (err) {
    // New version failed — keep old version active, mark new version failed
    await versionRepository.updateVersionStatus(versionId, 'failed').catch(() => {});
    console.error(`processNewVersion failed for ${documentId}:`, err instanceof Error ? err.message : err);
    throw err;
  }
}

export async function processDocument(
  documentId: string,
  userId: string
): Promise<void> {
  const document = await documentRepository.getDocumentById(documentId, userId);
  if (!document) {
    throw new Error('Document not found or access denied');
  }

  await documentRepository.updateDocumentStatus(documentId, 'processing');

  let versionId: string | null = null;

  try {
    const buffer = await storageService.downloadFile(document.storage_path);
    validatePdfBuffer(buffer, document.filename);
    const { pages, totalPages } = await pdfService.extractText(buffer);
    const chunks = chunkingService.chunkPages(pages);

    const version = await versionRepository.createVersion(
      documentId,
      1,
      document.storage_path
    );
    versionId = version.id;

    const contents = chunks.map((c) => c.content);
    const embeddings = await embeddingService.generateEmbeddings(contents);

    const chunkInserts: ChunkInsert[] = chunks.map((chunk, i) => ({
      document_id: documentId,
      document_version_id: version.id,
      user_id: userId,
      chunk_index: chunk.chunkIndex,
      page_number: chunk.pageNumber,
      content: chunk.content,
      embedding: embeddings[i],
    }));

    await chunkRepository.createChunks(chunkInserts);
    await versionRepository.updateVersionStatus(version.id, 'ready', totalPages);
    await documentRepository.setCurrentVersion(documentId, version.id);
    await documentRepository.updateDocumentStatus(documentId, 'ready');
  } catch (err) {
    if (versionId) {
      await versionRepository.updateVersionStatus(versionId, 'failed').catch(() => {});
    }
    await documentRepository.updateDocumentStatus(documentId, 'failed').catch(() => {});
    console.error(`processDocument failed for ${documentId}:`, err instanceof Error ? err.message : err);
    throw err;
  }
}
