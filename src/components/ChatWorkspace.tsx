import { useState, useRef, useEffect, type FormEvent } from 'react';
import {
  Send,
  BookOpen,
  FileSearch,
  Info,
  AlertTriangle,
  Upload,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import type { ChatMessage, DocumentRecord, SourceCitation } from '../types';

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  documents: DocumentRecord[];
  selectedDoc: DocumentRecord | null;
  isAsking: boolean;
  onAsk: (question: string) => void;
  onInspectCitation: (citation: SourceCitation) => void;
  onTriggerUpload: () => void;
  onClearChat: () => void;
}

const SUGGESTED_QUESTIONS = [
  'Summarize the main topics covered in these documents.',
  'What are the key conclusions or recommendations?',
  'List any important numbers, dates, or definitions mentioned.',
];

export function ChatWorkspace({
  messages,
  documents,
  selectedDoc,
  isAsking,
  onAsk,
  onInspectCitation,
  onTriggerUpload,
  onClearChat,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAsking]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isAsking || documents.length === 0) return;
    setInput('');
    onAsk(trimmed);
  };

  const hasDocs = documents.length > 0;
  const scopeLabel = selectedDoc
    ? `Searching inside ${selectedDoc.name}`
    : `Searching across ${documents.length} ${documents.length === 1 ? 'document' : 'documents'}`;

  return (
    <div className="flex h-full min-h-[540px] flex-col rounded-xl border border-slate-800/80 bg-[#0B1222]">
      {/* Workspace sub-header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 px-5 py-3.5">
        <div className="min-w-0">
          <h1 className="font-display text-base font-semibold text-slate-100">
            Document Q&amp;A
          </h1>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {hasDocs
              ? scopeLabel
              : 'Upload a PDF document to ask grounded questions'}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            disabled={isAsking}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New session</span>
          </button>
        )}
      </div>

      {/* Scrollable conversation area */}
      <div className="flex-1 overflow-y-auto px-5 py-6">
        {!hasDocs && messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#0F172A] text-blue-400">
              <FileSearch className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-slate-100 text-balance">
              Ask questions grounded in your PDFs
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              KnowledgeLens AI extracts text page-by-page, generates semantic
              vector embeddings, and answers strictly from your uploaded
              documents with filename and page citations.
            </p>

            <div className="mt-6 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-lg border border-slate-800/80 bg-[#0F172A] p-3.5">
                <p className="font-mono text-xs font-medium text-blue-400 tabular-nums">
                  01
                </p>
                <p className="mt-1 text-xs font-medium text-slate-200">
                  Upload PDFs
                </p>
                <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                  Papers, manuals, notes, or reports up to 20 MB.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800/80 bg-[#0F172A] p-3.5">
                <p className="font-mono text-xs font-medium text-blue-400 tabular-nums">
                  02
                </p>
                <p className="mt-1 text-xs font-medium text-slate-200">
                  Ask Anything
                </p>
                <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                  Vector search retrieves the most relevant passages.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800/80 bg-[#0F172A] p-3.5">
                <p className="font-mono text-xs font-medium text-blue-400 tabular-nums">
                  03
                </p>
                <p className="mt-1 text-xs font-medium text-slate-200">
                  Verify Citations
                </p>
                <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                  Inspect exact page numbers and quoted snippets.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onTriggerUpload}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload your first PDF</span>
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center py-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-[#0F172A] text-blue-400">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-100">
              Documents ready for questions
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Ask a specific question below or try one of these starting prompts.
            </p>

            <div className="mt-6 flex w-full flex-col gap-2">
              {SUGGESTED_QUESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onAsk(suggestion)}
                  disabled={isAsking}
                  className="rounded-lg border border-slate-800/90 bg-[#0F172A] px-4 py-3 text-left text-sm text-slate-200 transition-colors hover:border-blue-500/50 hover:bg-[#131F38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[82%] space-y-1">
                    {msg.scopedDocName && (
                      <p className="text-right font-mono text-[11px] text-slate-500">
                        Scoped to {msg.scopedDocName}
                      </p>
                    )}
                    <div className="rounded-xl bg-blue-600 px-4 py-3 text-sm leading-relaxed text-white">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div className="w-full rounded-xl border border-slate-800/80 bg-[#0F172A] p-4 sm:p-5">
                    {msg.isError ? (
                      <div className="flex items-start gap-2.5 text-sm text-rose-200">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                          aria-hidden="true"
                        />
                        <p className="leading-relaxed whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      </div>
                    ) : (
                      <>
                        {msg.foundInDocuments === false && (
                          <div className="mb-3 flex items-center gap-2 text-xs font-medium text-amber-300">
                            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Not found in the uploaded documents</span>
                          </div>
                        )}

                        <p className="text-[15px] leading-relaxed text-slate-100 whitespace-pre-wrap">
                          {msg.content}
                        </p>

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-4 border-t border-slate-800/80 pt-3.5">
                            <p className="mb-2 text-xs font-medium text-slate-400">
                              Source citations ({msg.sources.length}) — click to inspect passage
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {msg.sources.map((src) => (
                                <button
                                  key={src.chunkId}
                                  type="button"
                                  onClick={() => onInspectCitation(src)}
                                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0B1222] px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-blue-500/60 hover:bg-[#131F38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                >
                                  <span className="max-w-[180px] truncate font-medium text-blue-300">
                                    {src.docName}
                                  </span>
                                  <span className="text-slate-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono text-slate-300 tabular-nums">
                                    Page {src.pageNumber}
                                  </span>
                                  <span className="text-slate-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono text-slate-400 tabular-nums">
                                    {src.relevance}%
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isAsking && (
              <div
                aria-live="polite"
                className="w-full rounded-xl border border-slate-800/80 bg-[#0F172A] p-5"
              >
                <div className="flex items-center gap-2.5 text-sm text-blue-300">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Searching document vectors and grounding answer...</span>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="h-3.5 w-11/12 rounded bg-slate-800/70 animate-pulse" />
                  <div className="h-3.5 w-3/4 rounded bg-slate-800/50 animate-pulse" />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Question Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800/80 bg-[#0B1222] p-4"
      >
        <div className="mx-auto flex max-w-3xl items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!hasDocs || isAsking}
            maxLength={2000}
            aria-label="Ask a question about your uploaded PDFs"
            placeholder={
              hasDocs
                ? 'Ask a question about your uploaded PDF documents...'
                : 'Upload at least one PDF document to start asking questions'
            }
            className="h-11 flex-1 rounded-lg border border-slate-700/80 bg-[#0F172A] px-4 text-sm text-slate-100 placeholder-slate-500 transition-colors focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!hasDocs || isAsking || !input.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </div>
      </form>
    </div>
  );
}
