import gemini from '../config/gemini';

const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-001';
const OUTPUT_DIMENSIONS = 768; // matches vector(768) in the database schema
const BATCH_SIZE = 20;
const BATCH_DELAY_MS = 500;
const MAX_RETRIES = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function embedWithRetry(texts: string[]): Promise<number[][]> {
  const model = gemini.getGenerativeModel({ model: EMBEDDING_MODEL });
  let lastError: Error = new Error('Unknown error');

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const results: number[][] = [];

      for (const text of texts) {
        const response = await model.embedContent({
          content: { role: 'user', parts: [{ text }] },
          // outputDimensionality is supported by the API but not yet typed in the SDK
          ...(({ outputDimensionality: OUTPUT_DIMENSIONS }) as Record<string, unknown>),
        } as Parameters<typeof model.embedContent>[0]);
        results.push(response.embedding.values);
      }

      return results;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const isTransient =
        lastError.message.includes('429') ||
        lastError.message.includes('503') ||
        lastError.message.includes('500') ||
        lastError.message.toLowerCase().includes('rate') ||
        lastError.message.toLowerCase().includes('quota') ||
        lastError.message.toLowerCase().includes('unavailable');

      if (!isTransient || attempt === MAX_RETRIES) break;

      const backoffMs = Math.pow(2, attempt) * 1000;
      console.warn(`Embedding attempt ${attempt} failed, retrying in ${backoffMs}ms: ${lastError.message}`);
      await sleep(backoffMs);
    }
  }

  throw new Error(`Embedding failed after ${MAX_RETRIES} attempts: ${lastError.message}`);
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const results = await embedWithRetry([text]);
  return results[0];
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const batchEmbeddings = await embedWithRetry(batch);
    allEmbeddings.push(...batchEmbeddings);

    if (i + BATCH_SIZE < texts.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  return allEmbeddings;
}
