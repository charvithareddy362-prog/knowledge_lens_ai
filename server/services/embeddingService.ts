import { combineSignals, getGeminiClient, withGeminiRetry } from './geminiClient.ts';

const EMBEDDING_MODEL = 'gemini-embedding-2';
const BATCH_SIZE = 20;
const BATCH_CONCURRENCY = 3;
const EMBED_TIMEOUT_MS = 25_000;
const QUERY_EMBED_TIMEOUT_MS = 10_000;

export interface EmbedOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  retryOnTimeout?: boolean;
  signal?: AbortSignal;
}

function normalizeVector(values: number[]): number[] {
  let sumSquares = 0;
  for (let i = 0; i < values.length; i++) {
    sumSquares += values[i] * values[i];
  }
  const norm = Math.sqrt(sumSquares);
  if (norm === 0) return values;
  return values.map((v) => v / norm);
}

/**
 * Generates normalized dense vector embeddings for an array of text chunks
 * using Gemini's embedding model with bounded concurrency and per-request timeouts.
 */
export async function embedTexts(
  texts: string[],
  options: EmbedOptions = {}
): Promise<number[][]> {
  if (texts.length === 0) return [];

  const timeoutMs = options.timeoutMs ?? EMBED_TIMEOUT_MS;
  const maxAttempts = options.maxAttempts ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 600;
  const retryOnTimeout = options.retryOnTimeout ?? true;
  const signal = options.signal;

  const ai = getGeminiClient();
  const batches: string[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    batches.push(texts.slice(i, i + BATCH_SIZE));
  }

  const batchResults: number[][][] = new Array(batches.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < batches.length) {
      const currentIdx = nextIndex++;
      const batch = batches[currentIdx];
      const response = await withGeminiRetry(
        () =>
          ai.models.embedContent({
            model: EMBEDDING_MODEL,
            contents: batch.map((text) => ({ parts: [{ text }] })),
            config: {
              abortSignal: combineSignals(timeoutMs, signal),
            },
          }),
        { maxAttempts, baseDelayMs, retryOnTimeout, signal }
      );

      const embeddings = response.embeddings ?? [];
      if (embeddings.length !== batch.length) {
        throw new Error(
          `Embedding count mismatch: expected ${batch.length}, received ${embeddings.length}.`
        );
      }

      batchResults[currentIdx] = embeddings.map((item) => {
        const values = item.values ?? [];
        if (values.length === 0) {
          throw new Error('Received an empty embedding vector from the embedding model.');
        }
        return normalizeVector(values);
      });
    }
  }

  const workerCount = Math.min(BATCH_CONCURRENCY, batches.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return batchResults.flat();
}

export async function embedQuery(query: string, signal?: AbortSignal): Promise<number[]> {
  const [vector] = await embedTexts([query], {
    timeoutMs: QUERY_EMBED_TIMEOUT_MS,
    maxAttempts: 2,
    baseDelayMs: 400,
    retryOnTimeout: false,
    signal,
  });
  if (!vector) {
    throw new Error('Failed to generate query embedding.');
  }
  return vector;
}
