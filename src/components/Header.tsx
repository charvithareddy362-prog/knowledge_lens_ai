import { Upload } from 'lucide-react';

export type AppView = 'workspace' | 'architecture';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onTriggerUpload: () => void;
  isUploading: boolean;
}

export function Header({
  activeView,
  onChangeView,
  onTriggerUpload,
  isUploading,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-800/80 bg-[#0B1222]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onChangeView('workspace')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm shadow-blue-950/50">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
              <path d="M11 8v6" />
              <path d="M8 11h6" />
            </svg>
          </span>
          <span className="font-display text-[17px] font-semibold tracking-tight text-slate-50">
            KnowledgeLens AI
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="flex items-center gap-6" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => onChangeView('workspace')}
            className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded ${
              activeView === 'workspace'
                ? 'text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Workspace
            {activeView === 'workspace' && (
              <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-blue-500" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onChangeView('architecture')}
            className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded ${
              activeView === 'architecture'
                ? 'text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            How RAG Works
            {activeView === 'architecture' && (
              <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-blue-500" />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            disabled={isUploading}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{isUploading ? 'Indexing...' : 'Upload PDF'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
