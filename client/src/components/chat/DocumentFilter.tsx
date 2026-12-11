'use client';

import type { Document } from '@/lib/types';

interface Props {
  documents: Document[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export default function DocumentFilter({ documents, selectedIds, onChange }: Props) {
  const readyDocs = documents.filter((d) => d.status === 'ready');

  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((s) => s !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  function selectAll() {
    onChange([]);
  }

  if (readyDocs.length === 0) {
    return (
      <div className="text-xs text-gray-400 px-1">
        No ready documents. Upload and process a PDF first.
      </div>
    );
  }

  const allSelected = selectedIds.length === 0;

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={selectAll}
        className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
          allSelected
            ? 'bg-gray-900 text-white'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        All documents
      </button>
      {readyDocs.map((doc) => {
        const active = selectedIds.includes(doc.id);
        return (
          <button
            key={doc.id}
            onClick={() => toggle(doc.id)}
            className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors truncate ${
              active
                ? 'bg-gray-900 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            title={doc.filename}
          >
            {doc.filename}
          </button>
        );
      })}
    </div>
  );
}
