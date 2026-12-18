import { FileText, Trash2, Layers } from 'lucide-react';
import type { DocumentRecord } from '../types';

interface DocumentLibraryProps {
  documents: DocumentRecord[];
  totalChunks: number;
  selectedDocId: string | null;
  onSelectDoc: (docId: string | null) => void;
  onDeleteDoc: (docId: string) => void;
  onClearAll: () => void;
  isLoading: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentLibrary({
  documents,
  totalChunks,
  selectedDocId,
  onSelectDoc,
  onDeleteDoc,
  onClearAll,
  isLoading,
}: DocumentLibraryProps) {
  return (
    <section aria-label="Document Library" className="flex flex-1 flex-col min-h-0">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-200">
            Indexed Documents
          </h2>
          <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
            {documents.length} {documents.length === 1 ? 'file' : 'files'} · {totalChunks}{' '}
            {totalChunks === 1 ? 'chunk' : 'chunks'}
          </p>
        </div>

        {documents.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-medium text-slate-400 transition-colors hover:text-rose-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1.5 py-1"
          >
            Clear all
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2.5 py-2">
          <div className="h-14 rounded-lg bg-slate-800/40 animate-pulse" />
          <div className="h-14 rounded-lg bg-slate-800/30 animate-pulse" />
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-slate-800/80 bg-[#0F172A]/60 px-4 py-8 text-center">
          <Layers className="mx-auto h-6 w-6 text-slate-600" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-slate-300">
            No documents indexed
          </p>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Uploaded PDFs will appear here with their page and chunk counts.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onSelectDoc(null)}
            className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              selectedDocId === null
                ? 'border-blue-500/60 bg-blue-600/15 text-blue-100'
                : 'border-slate-800/80 bg-[#0F172A] text-slate-300 hover:border-slate-700 hover:bg-[#131F38]'
            }`}
          >
            <span className="font-medium">Search all documents</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {documents.length} PDFs
            </span>
          </button>

          <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0F172A]">
            {documents.map((doc) => {
              const isSelected = selectedDocId === doc.id;
              return (
                <div
                  key={doc.id}
                  className={`group flex items-center justify-between gap-2 px-3 py-2.5 transition-colors first:rounded-t-xl last:rounded-b-xl ${
                    isSelected ? 'bg-blue-600/15' : 'hover:bg-[#131F38]/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDoc(isSelected ? null : doc.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
                  >
                    <FileText
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isSelected ? 'text-blue-400' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          isSelected ? 'text-blue-100' : 'text-slate-200'
                        }`}
                        title={doc.name}
                      >
                        {doc.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {doc.totalPages} {doc.totalPages === 1 ? 'page' : 'pages'} ·{' '}
                        {doc.chunkCount} chunks · {formatBytes(doc.fileSize)}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDoc(doc.id)}
                    aria-label={`Remove ${doc.name}`}
                    title={`Remove ${doc.name}`}
                    className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
