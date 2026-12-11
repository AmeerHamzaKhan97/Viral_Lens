'use client';

import { useEffect, useRef } from 'react';
import type { Document, DocumentStatus } from '@/lib/types';

interface Props {
  documents: Document[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onRefresh: () => void;
  onDelete?: (doc: Document) => void;
  onReplace?: (doc: Document) => void;
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const styles: Record<DocumentStatus, string> = {
    uploading: 'bg-gray-100 text-gray-600',
    processing: 'bg-amber-100 text-amber-700',
    ready: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {status}
    </span>
  );
}

function SkeletonRow() {
  return (
    <tr>
      {[1, 2, 3, 4].map((i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 rounded bg-gray-100 animate-pulse" />
        </td>
      ))}
    </tr>
  );
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  if (diffSecs < 60) return 'just now';
  const diffMins = Math.floor(diffSecs / 60);
  if (diffMins < 60) return `${diffMins} minute${diffMins === 1 ? '' : 's'} ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
}

const TERMINAL_STATUSES: DocumentStatus[] = ['ready', 'failed'];
const POLL_INTERVAL_MS = 3000;

export default function DocumentList({
  documents,
  loading,
  error,
  onRetry,
  onRefresh,
  onDelete,
  onReplace,
}: Props) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll every 3 seconds while any document is in a non-terminal state
  useEffect(() => {
    const hasInProgress = documents.some(
      (d) => !TERMINAL_STATUSES.includes(d.status)
    );

    if (hasInProgress) {
      intervalRef.current = setInterval(onRefresh, POLL_INTERVAL_MS);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [documents, onRefresh]);

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Filename</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Uploaded</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </tbody>
        </table>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm text-red-600 mb-3">{error}</p>
        <button
          onClick={onRetry}
          className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-100 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
        <p className="text-sm text-gray-500">No documents yet. Upload your first PDF above.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Filename</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Uploaded</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {documents.map((doc) => (
            <tr key={doc.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 max-w-xs truncate">
                {doc.filename}
              </td>
              <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                {formatRelativeTime(doc.created_at)}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={doc.status} />
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onReplace?.(doc)}
                    disabled={doc.status === 'processing' || doc.status === 'uploading'}
                    className="rounded px-2 py-1 text-xs text-gray-600 border border-gray-200 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Replace
                  </button>
                  <button
                    onClick={() => onDelete?.(doc)}
                    disabled={doc.status === 'processing' || doc.status === 'uploading'}
                    className="rounded px-2 py-1 text-xs text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
