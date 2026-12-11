// pdf-parse ships CommonJS and its @types definition has call-signature issues
// with strict mode — import via require to bypass that.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (
  dataBuffer: Buffer,
  options?: {
    pagerender?: (pageData: {
      getTextContent: () => Promise<{ items: { str: string }[] }>;
    }) => Promise<string>;
  }
) => Promise<{ text: string; numpages: number }>;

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

export async function extractText(buffer: Buffer): Promise<ExtractResult> {
  let totalPages: number;

  // First pass: validate the PDF and get page count.
  try {
    const meta = await pdfParse(buffer);
    if (!meta.text || meta.text.trim().length === 0) {
      throw new EmptyPdfError();
    }
    totalPages = meta.numpages;
  } catch (err: unknown) {
    if (err instanceof EmptyPdfError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password')) {
      throw new Error('PDF is password-protected and cannot be processed.');
    }
    throw new Error(`Failed to load PDF: ${msg}`);
  }

  // Second pass: collect per-page text via the pagerender callback.
  const pageTexts: string[] = [];
  await pdfParse(buffer, {
    pagerender: (pageData) =>
      pageData.getTextContent().then((content) => {
        const text = content.items.map((item) => item.str).join(' ').trim();
        pageTexts.push(text);
        return text;
      }),
  });

  const pages: PageText[] = Array.from({ length: totalPages }, (_, i) => ({
    pageNumber: i + 1,
    text: pageTexts[i] ?? '',
  }));

  return { pages, totalPages };
}
