import { ArrowLeft } from 'lucide-react';
import type { DocumentRecord } from '../types';

interface ArchitectureGuideProps {
  documents: DocumentRecord[];
  totalChunks: number;
  onBackToWorkspace: () => void;
}

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Page-Aware PDF Extraction',
    module: 'server/services/pdfService.ts',
    description:
      'Uploaded PDFs are validated on the server and parsed page-by-page using pdfjs-dist so every extracted paragraph keeps its exact page number.',
  },
  {
    step: '02',
    title: 'Overlapping Text Chunking',
    module: 'server/services/chunkerService.ts',
    description:
      'Long pages are divided into 750-character chunks with 140 characters of overlap at sentence boundaries. Overlap preserves context when ideas span chunk borders.',
  },
  {
    step: '03',
    title: 'Dense Vector Embeddings',
    module: 'server/services/embeddingService.ts',
    description:
      'Each chunk is converted into a normalized numerical vector using Gemini embeddings so semantic meaning can be compared mathematically.',
  },
  {
    step: '04',
    title: 'Vector Store & Cosine Similarity',
    module: 'server/services/vectorStore.ts',
    description:
      'Chunks and vectors are stored in a persisted vector index. When you ask a question, your query is embedded and scored against every chunk via cosine similarity.',
  },
  {
    step: '05',
    title: 'Grounded Generation & Citations',
    module: 'server/services/ragService.ts',
    description:
      'Only the highest-scoring chunks are sent to the language model with strict instructions: answer solely from the excerpts, cite the filename and page, or report that the answer was not found.',
  },
];

export function ArchitectureGuide({
  documents,
  totalChunks,
  onBackToWorkspace,
}: ArchitectureGuideProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-8 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-50 text-balance">
            How Retrieval-Augmented Generation Works
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            End-to-end architecture powering KnowledgeLens AI, from PDF upload to
            page-cited answers.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToWorkspace}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0F172A] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#131F38] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Workspace</span>
        </button>
      </div>

      {/* Live Index Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-4">
          <p className="text-xs font-medium text-slate-400">Indexed Documents</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {documents.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-4">
          <p className="text-xs font-medium text-slate-400">Stored Vector Chunks</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-blue-400 tabular-nums">
            {totalChunks}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A] p-4">
          <p className="text-xs font-medium text-slate-400">Retrieval Top-K</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            6 chunks
          </p>
        </div>
      </div>

      {/* Pipeline Steps */}
      <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0F172A]">
        {PIPELINE_STEPS.map((item) => (
          <div
            key={item.step}
            className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-6"
          >
            <span className="font-mono text-sm font-semibold text-blue-400 tabular-nums shrink-0">
              {item.step}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-100">
                  {item.title}
                </h2>
                <code className="font-mono text-xs text-slate-400">
                  {item.module}
                </code>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
