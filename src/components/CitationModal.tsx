import { useEffect } from 'react';
import { X, FileText } from 'lucide-react';
import type { SourceCitation } from '../types';

interface CitationModalProps {
  citation: SourceCitation | null;
  onClose: () => void;
}

export function CitationModal({ citation, onClose }: CitationModalProps) {
  useEffect(() => {
    if (!citation) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [citation, onClose]);

  if (!citation) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="citation-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-700/80 bg-[#0F172A] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="citation-modal-title"
                className="font-display text-base font-semibold text-slate-100 truncate"
              >
                {citation.docName}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                Page {citation.pageNumber} · {citation.relevance}% semantic match
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation inspector"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-xs font-medium text-slate-400">
            Extracted source passage
          </p>
          <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-800 bg-[#080E1A] p-4 text-sm leading-relaxed text-slate-200">
            {citation.snippet}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-[#131F38] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
