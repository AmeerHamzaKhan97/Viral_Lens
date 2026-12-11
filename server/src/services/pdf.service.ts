import path from 'path';

export class EmptyPdfError extends Error {
  constructor() {
    super('No text content found in PDF. The file may be scanned or image-only.');
    this.name = 'EmptyPdfError';
  }
}

export interface PageText {
  pageNumber: number;
  text: string;
}

export interface ExtractResult {
  pages: PageText[];
  totalPages: number;
}

// pdfjs-dist v4+ is ESM-only. We load it via dynamic import from this CJS module.
// The workerSrc must point to the actual worker file so Node.js can resolve it.
let pdfjsCache: Awaited<ReturnType<typeof loadPdfJs>> | null = null;

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

  // Resolve the worker path relative to the pdfjs package directory.
  // require.resolve is available in CJS context (which this compiles to).
  const pdfjsDir = path.dirname(require.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
  const workerPath = path.resolve(pdfjsDir, 'pdf.worker.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = `file:///${workerPath.replace(/\\/g, '/')}`;

  return pdfjs;
}

async function getPdfJs() {
  if (!pdfjsCache) {
    pdfjsCache = await loadPdfJs();
  }
  return pdfjsCache;
}

export async function extractText(buffer: Buffer): Promise<ExtractResult> {
  const pdfjs = await getPdfJs();

  let pdf: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>;

  try {
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useWorkerFetch: false,
      useSystemFonts: true,
    });
    pdf = await loadingTask.promise;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password')) {
      throw new Error('PDF is password-protected and cannot be processed.');
    }
    throw new Error(`Failed to load PDF: ${msg}`);
  }

  const totalPages = pdf.numPages;
  const pages: PageText[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Filter to real text items (not TextMarkedContent which has no str/transform)
    const items = textContent.items.filter(
      (item): item is (typeof textContent.items)[number] & { str: string; transform: number[] } =>
        'str' in item && 'transform' in item
    );

    if (items.length === 0) {
      pages.push({ pageNumber: pageNum, text: '' });
      continue;
    }

    // Sort by y descending (top of page first), then x ascending (left to right)
    // transform[4] = x, transform[5] = y in the PDF coordinate system
    items.sort((a, b) => {
      const yDiff = b.transform[5] - a.transform[5];
      if (Math.abs(yDiff) > 2) return yDiff;
      return a.transform[4] - b.transform[4];
    });

    // Join items; insert newline when y position changes significantly
    let text = '';
    let prevY: number | null = null;

    for (const item of items) {
      const y = item.transform[5];
      if (prevY !== null && Math.abs(prevY - y) > 5) {
        text += '\n';
      } else if (text.length > 0 && !text.endsWith(' ') && !text.endsWith('\n')) {
        text += ' ';
      }
      text += item.str;
      prevY = y;
    }

    pages.push({ pageNumber: pageNum, text: text.trim() });
  }

  const hasText = pages.some((p) => p.text.length > 0);
  if (!hasText) {
    throw new EmptyPdfError();
  }

  return { pages, totalPages };
}
