import { createClient } from './supabase';
import type { Document, UploadUrlResponse, ChatResponse } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Not authenticated');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.access_token}`,
  };
}

async function handleResponse<T>(res: globalThis.Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Request failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ── Documents ─────────────────────────────────────────────────────────────────

export async function requestUploadUrl(filename: string): Promise<UploadUrlResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/documents/upload-url`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ filename }),
  });
  return handleResponse<UploadUrlResponse>(res);
}

export async function uploadFileToStorage(signedUrl: string, file: File): Promise<void> {
  const res = await fetch(signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/pdf' },
    body: file,
  });
  if (!res.ok) throw new Error(`Storage upload failed with status ${res.status}`);
}

export async function triggerProcessing(documentId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/documents/${documentId}/process`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    throw new Error(`Processing trigger failed with status ${res.status}`);
  }
}

export async function listDocuments(): Promise<Document[]> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/documents`, { headers });
  const data = await handleResponse<{ documents: Document[] }>(res);
  return data.documents;
}

export async function getDocument(documentId: string): Promise<Document> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/documents/${documentId}`, { headers });
  const data = await handleResponse<{ document: Document }>(res);
  return data.document;
}

export async function deleteDocument(documentId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/documents/${documentId}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Delete failed with status ${res.status}`);
  }
}

export interface ReplaceUrlResponse {
  uploadUrl: string;
  versionId: string;
  storagePath: string;
}

export async function requestReplaceUrl(
  documentId: string,
  filename: string
): Promise<ReplaceUrlResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/documents/${documentId}/replace`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ filename }),
  });
  return handleResponse<ReplaceUrlResponse>(res);
}

export async function triggerVersionProcessing(
  documentId: string,
  versionId: string
): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `${API_URL}/api/documents/${documentId}/versions/${versionId}/process`,
    { method: 'POST', headers }
  );
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Version processing failed with status ${res.status}`);
  }
}

// ── Chat ──────────────────────────────────────────────────────────────────────

export async function askQuestion(
  question: string,
  documentIds?: string[]
): Promise<ChatResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/chat/ask`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ question, documentIds }),
  });
  return handleResponse<ChatResponse>(res);
}
