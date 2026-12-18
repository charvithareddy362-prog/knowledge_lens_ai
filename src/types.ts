export interface DocumentRecord {
  id: string;
  name: string;
  fileSize: number;
  totalPages: number;
  extractedPages: number;
  chunkCount: number;
  uploadedAt: string;
}

export interface SourceCitation {
  chunkId: string;
  docId: string;
  docName: string;
  pageNumber: number;
  relevance: number;
  snippet: string;
}

export interface AskResponse {
  answer: string;
  foundInDocuments: boolean;
  sources: SourceCitation[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  foundInDocuments?: boolean;
  sources?: SourceCitation[];
  isError?: boolean;
  scopedDocName?: string;
}

export interface UploadProgressState {
  phase: 'uploading' | 'processing';
  percent: number;
  fileName: string;
}
