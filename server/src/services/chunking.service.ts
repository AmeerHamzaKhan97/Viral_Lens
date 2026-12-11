import type { PageText } from './pdf.service';

export interface Chunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
}

export interface ChunkingOptions {
  chunkSize?: number;   // target chunk size in tokens (estimated as chars / 4)
  chunkOverlap?: number; // overlap in tokens between consecutive chunks
}

const DEFAULT_CHUNK_SIZE = 800;    // tokens
const DEFAULT_CHUNK_OVERLAP = 100; // tokens
const CHARS_PER_TOKEN = 4;

export function chunkPages(pages: PageText[], options: ChunkingOptions = {}): Chunk[] {
  const chunkSizeTokens = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const chunkOverlapTokens = options.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;

  const chunkSizeChars = chunkSizeTokens * CHARS_PER_TOKEN;
  const chunkOverlapChars = chunkOverlapTokens * CHARS_PER_TOKEN;
  const stepChars = chunkSizeChars - chunkOverlapChars;

  // Build a single character array with page-number metadata for each position
  const chars: string[] = [];
  const pageAtChar: number[] = [];

  for (const page of pages) {
    if (!page.text) continue;
    const text = page.text;
    for (let i = 0; i < text.length; i++) {
      chars.push(text[i]);
      pageAtChar.push(page.pageNumber);
    }
    // Add a space between pages to avoid words merging across page boundaries
    if (page.text.length > 0) {
      chars.push(' ');
      pageAtChar.push(page.pageNumber);
    }
  }

  const totalChars = chars.length;
  if (totalChars === 0) return [];

  const chunks: Chunk[] = [];
  let chunkIndex = 0;
  let start = 0;

  while (start < totalChars) {
    const end = Math.min(start + chunkSizeChars, totalChars);
    const content = chars.slice(start, end).join('').trim();

    if (content.length > 0) {
      // Assign the page number of the first character in this chunk
      const pageNumber = pageAtChar[start];
      chunks.push({ chunkIndex, pageNumber, content });
      chunkIndex++;
    }

    if (end === totalChars) break;
    start += stepChars;
  }

  return chunks;
}
