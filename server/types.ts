export interface PageContent {
  pageNumber: number;
  text: string;
}

export interface DocumentChunk {
  id: string;
  docId: string;
  docName: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
}

export interface StoredChunk extends DocumentChunk {
  embedding: number[];
}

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
