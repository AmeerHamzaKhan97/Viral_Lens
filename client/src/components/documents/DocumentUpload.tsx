'use client';

import { useRef, useState } from 'react';
import { requestUploadUrl, uploadFileToStorage, triggerProcessing } from '@/lib/api';

interface Props {
  onUploadComplete: () => void;
}

type UploadState = 'idle' | 'uploading' | 'processing' | 'done' | 'error';

export default function DocumentUpload({ onUploadComplete }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setError(null);
    setState('idle');

    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are allowed.');
      return;
    }

    const maxBytes = (parseInt(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? '20', 10)) * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`File is too large. Maximum size is ${process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 20} MB.`);
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) return;
    setError(null);
    setState('uploading');

    try {
      const { documentId, uploadUrl } = await requestUploadUrl(selectedFile.name);
      await uploadFileToStorage(uploadUrl, selectedFile);

      setState('processing');
      await triggerProcessing(documentId);

      setState('done');
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      onUploadComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      setState('error');
    }
  }

  const busy = state === 'uploading' || state === 'processing';

  return (
    <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6">
      <p className="text-sm font-medium text-gray-700 mb-3">Upload a PDF document</p>

      <div className="flex items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          disabled={busy}
          className="text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 disabled:opacity-50"
        />
        <button
          onClick={handleUpload}
          disabled={!selectedFile || busy}
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {state === 'uploading' ? 'Uploading…' : state === 'processing' ? 'Processing…' : 'Upload'}
        </button>
      </div>

      {selectedFile && state === 'idle' && (
        <p className="mt-2 text-xs text-gray-500">{selectedFile.name}</p>
      )}

      {state === 'done' && (
        <p className="mt-2 text-xs text-green-600">Upload complete. Processing started.</p>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
