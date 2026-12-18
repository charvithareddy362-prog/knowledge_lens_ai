import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { DocumentRecord, StoredChunk } from '../types.ts';

interface PersistedKnowledgeBase {
  documents: DocumentRecord[];
  chunks: StoredChunk[];
}

export interface SearchMatch {
  chunk: StoredChunk;
  score: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'knowledge-base.json');

function assertConfinedPath(targetPath: string): void {
  if (!targetPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

class LocalVectorStore {
  private documents: DocumentRecord[] = [];
  private chunks: StoredChunk[] = [];
  private loaded = false;

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;

    try {
      assertConfinedPath(STORE_PATH);
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedKnowledgeBase>;
        if (Array.isArray(parsed.documents) && Array.isArray(parsed.chunks)) {
          this.documents = parsed.documents;
          this.chunks = parsed.chunks;
        }
      }
    } catch (err) {
      console.warn('Could not load persisted vector store, starting empty:', err);
      this.documents = [];
      this.chunks = [];
    }
  }

  private persist(): void {
    assertConfinedPath(STORE_PATH);
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    // Unique temp filename per write prevents collisions during concurrent operations
    const tempPath = path.resolve(
      DATA_DIR,
      `knowledge-base.${process.pid}.${crypto.randomUUID()}.tmp.json`
    );
    assertConfinedPath(tempPath);
    const payload: PersistedKnowledgeBase = {
      documents: this.documents,
      chunks: this.chunks,
    };

    try {
      fs.writeFileSync(tempPath, JSON.stringify(payload), 'utf-8');
      fs.renameSync(tempPath, STORE_PATH);
    } finally {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    }
  }

  addDocument(doc: DocumentRecord, chunks: StoredChunk[]): void {
    this.ensureLoaded();
    this.documents.unshift(doc);
    this.chunks.push(...chunks);
    this.persist();
  }

  listDocuments(): DocumentRecord[] {
    this.ensureLoaded();
    return [...this.documents];
  }

  getTotalChunks(): number {
    this.ensureLoaded();
    return this.chunks.length;
  }

  deleteDocument(docId: string): boolean {
    this.ensureLoaded();
    const initialLen = this.documents.length;
    this.documents = this.documents.filter((d) => d.id !== docId);
    if (this.documents.length === initialLen) return false;
    this.chunks = this.chunks.filter((c) => c.docId !== docId);
    this.persist();
    return true;
  }

  clear(): void {
    this.ensureLoaded();
    this.documents = [];
    this.chunks = [];
    this.persist();
  }

  similaritySearch(queryVector: number[], topK = 5, documentId?: string): SearchMatch[] {
    this.ensureLoaded();
    const candidates = documentId
      ? this.chunks.filter((c) => c.docId === documentId)
      : this.chunks;

    if (candidates.length === 0) return [];

    const scored: SearchMatch[] = candidates.map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryVector, chunk.embedding),
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

export const vectorStore = new LocalVectorStore();
