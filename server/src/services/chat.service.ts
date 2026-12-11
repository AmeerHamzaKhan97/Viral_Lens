import * as embeddingService from './embedding.service';
import * as chunkRepository from '../repositories/chunk.repository';
import * as ragService from './rag.service';
import type { SearchResult } from '../types';

export interface ChatSource {
  chunkId: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  excerpt: string;
}

export interface ChatAnswer {
  answer: string;
  sources: ChatSource[];
}

export async function askQuestion(
  userId: string,
  question: string,
  documentIds?: string[]
): Promise<ChatAnswer> {
  // Generate embedding for the question
  const queryEmbedding = await embeddingService.generateEmbedding(question);

  // Search for the top 10 most similar chunks scoped to this user
  const chunks = await chunkRepository.searchSimilarChunks(queryEmbedding, userId, {
    documentIds,
    limit: 10,
  });

  // If no chunks found, return a friendly message without calling Gemini
  if (chunks.length === 0) {
    return {
      answer:
        documentIds && documentIds.length > 0
          ? 'No content found in the selected documents. Try selecting different documents or uploading new ones.'
          : 'You have no processed documents to search. Upload and process a PDF first.',
      sources: [],
    };
  }

  // Generate a grounded answer with citations
  const { answer, citedChunkIds } = await ragService.generateAnswer(question, chunks);

  // Build a lookup map for quick chunk access
  const chunkMap = new Map<string, SearchResult>(chunks.map((c) => [c.id, c]));

  // Enrich cited chunk IDs with document metadata
  const sources: ChatSource[] = citedChunkIds
    .map((id) => {
      const chunk = chunkMap.get(id);
      if (!chunk) return null;
      return {
        chunkId: chunk.id,
        documentId: chunk.documentId,
        documentName: chunk.documentName,
        pageNumber: chunk.pageNumber,
        excerpt: chunk.content.slice(0, 300),
      };
    })
    .filter((s): s is ChatSource => s !== null);

  return { answer, sources };
}
