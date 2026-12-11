import supabase from '../config/supabase';
import { sanitizeFilename } from '../utils/fileValidation';

const BUCKET = 'documents';
const SIGNED_URL_EXPIRY_SECONDS = 60;

// Storage path convention: {userId}/{documentId}/{sanitizedFilename}
function buildStoragePath(userId: string, documentId: string, filename: string): string {
  const safe = sanitizeFilename(filename);
  return `${userId}/${documentId}/${safe}`;
}

export interface UploadUrlResult {
  signedUrl: string;
  storagePath: string;
}

export async function generateUploadUrl(
  userId: string,
  documentId: string,
  filename: string
): Promise<UploadUrlResult> {
  const storagePath = buildStoragePath(userId, documentId, filename);

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new Error(`Failed to generate upload URL: ${error?.message ?? 'unknown error'}`);
  }

  return { signedUrl: data.signedUrl, storagePath };
}

export async function downloadFile(storagePath: string): Promise<Buffer> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .download(storagePath);

  if (error || !data) {
    throw new Error(`Failed to download file at "${storagePath}": ${error?.message ?? 'unknown error'}`);
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteFile(storagePath: string): Promise<void> {
  const { error } = await supabase.storage
    .from(BUCKET)
    .remove([storagePath]);

  if (error) {
    // Log but do not throw — deletion failures must not abort document deletion
    console.error(`Failed to delete storage file "${storagePath}": ${error.message}`);
  }
}
