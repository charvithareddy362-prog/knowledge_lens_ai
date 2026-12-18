import { ThinkingLevel, Type } from '@google/genai';
import {
  combineSignals,
  getGeminiClient,
  isTransientGeminiError,
  withGeminiRetry,
} from './geminiClient.ts';
import { embedQuery } from './embeddingService.ts';
import { vectorStore } from './vectorStore.ts';
import type { AskResponse, SourceCitation } from '../types.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const PRIMARY_TIMEOUT_MS = 12_000;
const FALLBACK_TIMEOUT_MS = 16_000;
const TOP_K = 6;
// Empirically calibrated for gemini-embedding-2 normalized cosine scores:
// off-topic queries score ~0.43-0.52, while relevant & summary queries score >= 0.57.
const MIN_SIMILARITY_SCORE = 0.56;

interface StructuredRagOutput {
  foundInDocuments: boolean;
  answer: string;
  citedIndices: number[];
}

interface GenerateGroundedOptions {
  model: string;
  formattedContext: string;
  question: string;
  excerptCount: number;
  timeoutMs: number;
  maxAttempts: number;
  signal?: AbortSignal;
}

async function generateGroundedJson({
  model,
  formattedContext,
  question,
  excerptCount,
  timeoutMs,
  maxAttempts,
  signal,
}: GenerateGroundedOptions) {
  const ai = getGeminiClient();
  return withGeminiRetry(
    () =>
      ai.models.generateContent({
        model,
        contents: `DOCUMENT EXCERPTS:\n${formattedContext}\n\nUSER QUESTION:\n${question}`,
        config: {
          abortSignal: combineSignals(timeoutMs, signal),
          ...(model === PRIMARY_MODEL
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          systemInstruction: [
            'You are KnowledgeLens AI, a strictly grounded document question-answering assistant.',
            'You MUST answer the user question using ONLY the facts explicitly stated in the provided DOCUMENT EXCERPTS.',
            'Do NOT use outside knowledge, assumptions, or extrapolation.',
            'If the excerpts do not contain enough information to answer the question, set foundInDocuments to false, write a clear message stating that the uploaded documents do not contain information to answer the question, and return an empty citedIndices array [].',
            `If the excerpts DO answer the question, set foundInDocuments to true, provide a clear and well-structured answer, and list ONLY the exact 1-based excerpt numbers (integers from 1 to ${excerptCount}) that directly support your answer in citedIndices.`,
          ].join(' '),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              foundInDocuments: {
                type: Type.BOOLEAN,
                description:
                  'True only if the provided document excerpts contain sufficient information to answer the question.',
              },
              answer: {
                type: Type.STRING,
                description:
                  'The grounded answer based solely on the document excerpts, or a clear statement that the answer could not be found in the uploaded documents.',
              },
              citedIndices: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER },
                description:
                  `Exact 1-based excerpt numbers (1..${excerptCount}) actually used to support the answer; empty array if foundInDocuments is false.`,
              },
            },
            required: ['foundInDocuments', 'answer', 'citedIndices'],
          },
        },
      }),
    {
      maxAttempts,
      baseDelayMs: 500,
      retryOnTimeout: false,
      signal,
    }
  );
}

/**
 * Executes the full Retrieval-Augmented Generation (RAG) pipeline:
 * 1. Embed the user's question.
 * 2. Retrieve the most relevant PDF chunks via cosine similarity.
 * 3. Filter out chunks below MIN_SIMILARITY_SCORE so unrelated content is never passed.
 * 4. Prompt Gemini (single 12s attempt on primary, immediate fallback to 16s flash-lite on 429/503/timeout).
 * 5. Return the grounded answer with verified filename & page citations only for cited excerpts.
 */
export async function answerQuestion(
  question: string,
  documentId?: string,
  signal?: AbortSignal
): Promise<AskResponse> {
  const docs = vectorStore.listDocuments();
  if (docs.length === 0) {
    return {
      foundInDocuments: false,
      answer:
        'No documents are currently uploaded. Please upload at least one PDF document first so I can search its contents.',
      sources: [],
    };
  }

  const queryVector = await embedQuery(question, signal);
  const matches = vectorStore.similaritySearch(queryVector, TOP_K, documentId);
  const relevantMatches = matches.filter((m) => m.score >= MIN_SIMILARITY_SCORE);

  if (relevantMatches.length === 0) {
    return {
      foundInDocuments: false,
      answer:
        'I could not find sufficiently relevant information in the uploaded documents to answer that question. Try rephrasing your question or uploading a document that covers this topic.',
      sources: [],
    };
  }

  const formattedContext = relevantMatches
    .map(
      (match, idx) =>
        `[Excerpt ${idx + 1}] (Document: ${match.chunk.docName}, Page: ${match.chunk.pageNumber})\n${match.chunk.text}`
    )
    .join('\n\n---\n\n');

  let response;
  try {
    response = await generateGroundedJson({
      model: PRIMARY_MODEL,
      formattedContext,
      question,
      excerptCount: relevantMatches.length,
      timeoutMs: PRIMARY_TIMEOUT_MS,
      maxAttempts: 1,
      signal,
    });
  } catch (primaryErr) {
    if (signal?.aborted || !isTransientGeminiError(primaryErr)) {
      throw primaryErr;
    }
    console.warn(
      `[RAG] Primary model (${PRIMARY_MODEL}) unavailable or timed out, falling back immediately to ${FALLBACK_MODEL}.`
    );
    response = await generateGroundedJson({
      model: FALLBACK_MODEL,
      formattedContext,
      question,
      excerptCount: relevantMatches.length,
      timeoutMs: FALLBACK_TIMEOUT_MS,
      maxAttempts: 2,
      signal,
    });
  }

  const rawJson = (response.text ?? '').trim();
  let parsed: StructuredRagOutput;
  try {
    parsed = JSON.parse(rawJson) as StructuredRagOutput;
  } catch {
    return {
      foundInDocuments: false,
      answer:
        'I could not reliably verify the answer against the uploaded documents. Please try asking your question again.',
      sources: [],
    };
  }

  if (!parsed.foundInDocuments) {
    return {
      foundInDocuments: false,
      answer:
        parsed.answer ||
        'The uploaded documents do not contain information to answer this question.',
      sources: [],
    };
  }

  // Strictly include ONLY chunks explicitly cited by the model (1-based index).
  const validIndices = Array.isArray(parsed.citedIndices)
    ? Array.from(
        new Set(
          parsed.citedIndices.filter(
            (i) => Number.isInteger(i) && i >= 1 && i <= relevantMatches.length
          )
        )
      )
    : [];

  if (validIndices.length === 0) {
    return {
      foundInDocuments: false,
      answer:
        'I could not verify exact supporting citations from the uploaded documents for this answer. Please rephrase your question or ask about a specific section.',
      sources: [],
    };
  }

  const selectedMatches = validIndices.map((i) => relevantMatches[i - 1]);
  const sources: SourceCitation[] = selectedMatches.map((m) => ({
    chunkId: m.chunk.id,
    docId: m.chunk.docId,
    docName: m.chunk.docName,
    pageNumber: m.chunk.pageNumber,
    relevance: Math.round(m.score * 100),
    snippet: m.chunk.text,
  }));

  return {
    foundInDocuments: true,
    answer: parsed.answer,
    sources,
  };
}
