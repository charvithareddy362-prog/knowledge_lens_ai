import { useState, type DragEvent, type RefObject } from 'react';
import { UploadCloud, AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { UploadProgressState } from '../types';

interface PdfUploadZoneProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileSelected: (file: File) => void;
  uploadProgress: UploadProgressState | null;
  error: string | null;
  successMessage: string | null;
  onDismissFeedback: () => void;
}

export function PdfUploadZone({
  fileInputRef,
  onFileSelected,
  uploadProgress,
  error,
  successMessage,
  onDismissFeedback,
}: PdfUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!uploadProgress) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploadProgress) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const isBusy = Boolean(uploadProgress);

  return (
    <section aria-label="PDF Document Upload" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold text-slate-200">
          Upload PDF
        </h2>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          Max 20 MB
        </span>
      </div>

      <div
        role="button"
        tabIndex={isBusy ? -1 : 0}
        aria-label="Upload a PDF document by clicking or dragging a file here"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!isBusy) fileInputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (!isBusy && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`rounded-xl border border-dashed p-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          isBusy
            ? 'cursor-wait border-blue-500/40 bg-blue-950/20'
            : isDragging
              ? 'cursor-copy border-blue-400 bg-blue-600/10'
              : 'cursor-pointer border-slate-700/80 bg-[#0F172A] hover:border-blue-500/60 hover:bg-[#131F38]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelected(file);
            e.target.value = '';
          }}
        />

        {uploadProgress ? (
          <div className="space-y-3 py-1">
            <div className="flex items-center justify-center gap-2 text-blue-400">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-100 truncate max-w-[240px]">
                {uploadProgress.fileName}
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-500 transition-[width] duration-200"
                style={{
                  width:
                    uploadProgress.phase === 'processing'
                      ? '100%'
                      : `${Math.max(8, uploadProgress.percent)}%`,
                }}
              />
            </div>

            <p className="text-xs text-slate-400">
              {uploadProgress.phase === 'uploading'
                ? `Uploading file (${uploadProgress.percent}%)`
                : 'Extracting pages, chunking text, and generating embeddings...'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#131F38] text-blue-400">
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-200">
              Drop a PDF here or click to browse
            </p>
            <p className="text-xs text-slate-400">
              Text is extracted page-by-page for exact citations
            </p>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2.5 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span className="leading-relaxed">{error}</span>
          </div>
          <button
            type="button"
            onClick={onDismissFeedback}
            aria-label="Dismiss error"
            className="text-rose-300/80 hover:text-rose-100 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {successMessage && !error && (
        <div
          role="status"
          className="flex items-start justify-between gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-200"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="leading-relaxed">{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissFeedback}
            aria-label="Dismiss notification"
            className="text-emerald-300/80 hover:text-emerald-100 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
