'use client';

import { useState, useEffect, useCallback } from 'react';
import ChatInterface from '@/components/chat/ChatInterface';
import DocumentFilter from '@/components/chat/DocumentFilter';
import { listDocuments } from '@/lib/api';
import type { Document } from '@/lib/types';

export default function ChatView() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const fetchDocuments = useCallback(async () => {
    try {
      const docs = await listDocuments();
      setDocuments(docs);
    } catch {
      // Non-critical
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  return (
    <div className="flex h-[calc(100vh-57px)] overflow-hidden">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-30 w-64 shrink-0 flex flex-col border-r border-gray-200 bg-white px-4 py-5 gap-4 transition-transform md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between md:block">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Filter documents
          </h2>
          <button
            className="md:hidden text-gray-400 hover:text-gray-600"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>
        <DocumentFilter
          documents={documents}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
        />
      </aside>

      {/* Main chat */}
      <div className="flex-1 flex flex-col min-w-0 bg-gray-50">
        {/* Mobile filter toggle */}
        <div className="md:hidden border-b border-gray-200 bg-white px-4 py-2">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h18M7 8h10M10 12h4" />
            </svg>
            Filter documents
            {selectedIds.length > 0 && (
              <span className="ml-1 rounded-full bg-gray-900 text-white text-xs px-1.5 py-0.5">
                {selectedIds.length}
              </span>
            )}
          </button>
        </div>

        <ChatInterface selectedDocumentIds={selectedIds} />
      </div>
    </div>
  );
}
