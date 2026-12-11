'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import DocumentUpload from '@/components/documents/DocumentUpload';
import DocumentList from '@/components/documents/DocumentList';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import {
  listDocuments,
  deleteDocument,
  requestReplaceUrl,
  uploadFileToStorage,
  triggerVersionProcessing,
} from '@/lib/api';
import type { Document } from '@/lib/types';

export default function DocumentsView() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [replacingDoc, setReplacingDoc] = useState<Document | null>(null);
  const [replaceState, setReplaceState] = useState<'idle' | 'uploading' | 'processing' | 'error'>('idle');
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const fetchDocuments = useCallback(async () => {
    setError(null);
    try {
      const docs = await listDocuments();
      setDocuments(docs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshDocuments = useCallback(async () => {
    try {
      const docs = await listDocuments();
      setDocuments(docs);
    } catch {
      // Silently ignore polling errors
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }

  function handleRetry() {
    setLoading(true);
    fetchDocuments();
  }

  async function handleDelete(doc: Document) {
    if (!window.confirm(`Delete "${doc.filename}"? This cannot be undone.`)) return;
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    try {
      await deleteDocument(doc.id);
      showToast('Document deleted');
    } catch (err) {
      setDocuments((prev) => [doc, ...prev]);
      showToast(err instanceof Error ? err.message : 'Failed to delete document', 'error');
    }
  }

  function handleReplace(doc: Document) {
    setReplacingDoc(doc);
    setReplaceState('idle');
    setReplaceError(null);
  }

  function closeReplaceModal() {
    setReplacingDoc(null);
    setReplaceState('idle');
    setReplaceError(null);
  }

  async function handleReplaceUpload() {
    const file = replaceInputRef.current?.files?.[0];
    if (!file || !replacingDoc) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setReplaceError('Only PDF files are allowed.');
      return;
    }

    setReplaceError(null);
    setReplaceState('uploading');

    try {
      const { uploadUrl, versionId } = await requestReplaceUrl(replacingDoc.id, file.name);
      await uploadFileToStorage(uploadUrl, file);
      setReplaceState('processing');
      await triggerVersionProcessing(replacingDoc.id, versionId);
      closeReplaceModal();
      await fetchDocuments();
      showToast('Document replaced successfully');
    } catch (err) {
      setReplaceError(err instanceof Error ? err.message : 'Replacement failed. Please try again.');
      setReplaceState('error');
    }
  }

  const replaceBusy = replaceState === 'uploading' || replaceState === 'processing';

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Documents</h1>
        <p className="mt-1 text-sm text-gray-500">
          Upload PDF documents and ask questions about them.
        </p>
      </div>

      <DocumentUpload onUploadComplete={fetchDocuments} />

      <DocumentList
        documents={documents}
        loading={loading}
        error={error}
        onRetry={handleRetry}
        onRefresh={refreshDocuments}
        onDelete={handleDelete}
        onReplace={handleReplace}
      />

      {/* Replace modal */}
      {replacingDoc && (
        <Modal title="Replace document" onClose={closeReplaceModal}>
          <p className="text-sm text-gray-500">
            Replacing{' '}
            <span className="font-medium text-gray-700">{replacingDoc.filename}</span>.
            The old version will be retired once the new one processes successfully.
          </p>

          <input
            ref={replaceInputRef}
            type="file"
            accept=".pdf,application/pdf"
            disabled={replaceBusy}
            aria-label="Select replacement PDF"
            className="text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 disabled:opacity-50"
          />

          {replaceError && (
            <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2" role="alert">
              {replaceError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeReplaceModal} disabled={replaceBusy}>
              Cancel
            </Button>
            <Button onClick={handleReplaceUpload} disabled={replaceBusy}>
              {replaceState === 'uploading'
                ? 'Uploading…'
                : replaceState === 'processing'
                ? 'Processing…'
                : 'Upload replacement'}
            </Button>
          </div>
        </Modal>
      )}

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 text-sm rounded-lg px-4 py-2.5 shadow-lg text-white ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-gray-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
