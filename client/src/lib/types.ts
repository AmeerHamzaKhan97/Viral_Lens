import type { User } from '@supabase/supabase-js';

export type { User };

export interface AuthState {
  user: User | null;
  loading: boolean;
}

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

export interface UploadUrlResponse {
  documentId: string;
  uploadUrl: string;
  storagePath: string;
}

export interface ChatSource {
  chunkId: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  excerpt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
}
