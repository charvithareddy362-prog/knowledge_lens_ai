import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function hasGeminiApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }

  return cachedClient;
}

export function isAbortOrTimeoutError(error: unknown): boolean {
  const err = error as { name?: string; code?: string; message?: string };
  const name = err?.name || '';
  const code = err?.code || '';
  const msg = err?.message || '';
  return (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    code === 'ABORT_ERR' ||
    msg.toLowerCase().includes('aborted') ||
    msg.toLowerCase().includes('timed out')
  );
}

export function isTransientGeminiError(error: unknown): boolean {
  if (isAbortOrTimeoutError(error)) return true;
  const err = error as { status?: number; statusCode?: number; message?: string };
  const status = err?.statusCode || err?.status;
  const msg = err?.message || '';
  return (
    status === 503 ||
    status === 429 ||
    status === 504 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  retryOnTimeout?: boolean;
  signal?: AbortSignal;
}

export function combineSignals(timeoutMs: number, parentSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  return parentSignal ? AbortSignal.any([parentSignal, timeoutSignal]) : timeoutSignal;
}

function waitWithSignal(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    return new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Retries transient Gemini API errors (503 / 429 / optional timeout) with bounded
 * exponential backoff + jitter so requests fail fast rather than hanging.
 */
export async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  optionsOrMaxAttempts: number | RetryOptions = 2,
  legacyBaseDelayMs = 600
): Promise<T> {
  const options: RetryOptions =
    typeof optionsOrMaxAttempts === 'number'
      ? {
          maxAttempts: optionsOrMaxAttempts,
          baseDelayMs: legacyBaseDelayMs,
          retryOnTimeout: true,
        }
      : optionsOrMaxAttempts;

  const maxAttempts = options.maxAttempts ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 600;
  const retryOnTimeout = options.retryOnTimeout ?? true;
  const signal = options.signal;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw signal.reason instanceof Error
        ? signal.reason
        : new DOMException('Request aborted.', 'AbortError');
    }

    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (signal?.aborted) {
        throw error;
      }

      const isTimeout = isAbortOrTimeoutError(error);
      const isRetryable = isTimeout ? retryOnTimeout : isTransientGeminiError(error);

      if (attempt < maxAttempts && isRetryable) {
        const jitter = Math.floor(Math.random() * 200);
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
        await waitWithSignal(delayMs, signal);
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function extractReadableMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // Fall through to raw message
    }
  }
  return trimmed;
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  if (isAbortOrTimeoutError(error)) {
    return {
      status: 504,
      message: 'The AI service timed out while processing your request. Please try again.',
    };
  }

  const err = error as { status?: number; statusCode?: number; message?: string };
  const status = err?.statusCode || err?.status || 500;
  const rawMessage = err?.message || 'An unexpected AI service error occurred.';
  const cleanMessage = extractReadableMessage(rawMessage);

  if (
    status === 400 &&
    (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('GEMINI_API_KEY'))
  ) {
    return {
      status: 400,
      message:
        'Your Gemini API key appears missing or invalid. Please check it in the Settings > Secrets panel.',
    };
  }

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        'Gemini API permission denied. Please verify your API key in the Settings > Secrets panel.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota reached across available models. Please wait a moment and try again.',
    };
  }

  if (status === 503 || rawMessage.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message:
        'The AI models are temporarily experiencing high demand. Please try again in a few seconds.',
    };
  }

  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'Requested Gemini model could not be found. Please check model configuration.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: cleanMessage,
  };
}
