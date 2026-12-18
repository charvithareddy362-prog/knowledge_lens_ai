import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { formatGeminiError, hasGeminiApiKey } from './server/services/geminiClient.ts';
import { extractPagesFromPdf } from './server/services/pdfService.ts';
import { chunkDocumentPages } from './server/services/chunkerService.ts';
import { embedTexts } from './server/services/embeddingService.ts';
import { vectorStore } from './server/services/vectorStore.ts';
import { answerQuestion } from './server/services/ragService.ts';
import type { DocumentRecord, StoredChunk } from './server/types.ts';

// Use PORT unless NGINX_PORT owns that port (container proxy setup), in which case use DEFAULT_APP_PORT (3000)
const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
const PORT =
  Number(process.env.APP_PORT) ||
  (Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort
    ? envPort
    : defaultAppPort);
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS headers for API communication across local dev ports and preview origins
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (isPdfMime || isPdfExt) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF (.pdf) files are supported.'));
    }
  },
});

function parsePdfUpload(req: Request, res: Response): Promise<Express.Multer.File | undefined> {
  return new Promise((resolve, reject) => {
    upload.single('pdf')(req, res, (err: unknown) => {
      if (err) {
        reject(err);
      } else {
        resolve(req.file);
      }
    });
  });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    message: 'KnowledgeLens AI backend is running',
    ok: true,
    aiConfigured: hasGeminiApiKey(),
    documentsCount: vectorStore.listDocuments().length,
    totalChunks: vectorStore.getTotalChunks(),
  });
});

app.get('/api/documents', (_req: Request, res: Response) => {
  const documents = vectorStore.listDocuments();
  res.json({
    documents,
    totalChunks: vectorStore.getTotalChunks(),
  });
});

app.post('/api/upload', async (req: Request, res: Response) => {
  console.log('[Upload] Upload request received.');

  req.on('aborted', () => {
    console.warn('[Upload] Client aborted the upload request.');
  });

  let uploadedFile: Express.Multer.File | undefined;
  try {
    uploadedFile = await parsePdfUpload(req, res);
  } catch (err) {
    if (err instanceof multer.MulterError) {
      console.error(`[Upload] Multer upload error (${err.code}):`, err.message);
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'PDF file exceeds the 20 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Invalid file upload.';
    console.error('[Upload] File filter error:', message);
    res.status(400).json({ error: message });
    return;
  }

  if (!uploadedFile) {
    console.warn('[Upload] Request rejected: no PDF file attached under field "pdf".');
    res.status(400).json({ error: 'Please select a PDF file to upload.' });
    return;
  }

  const originalName = path.basename(uploadedFile.originalname).trim() || 'document.pdf';
  const docId = crypto.randomUUID();
  console.log(
    `[Upload] File received: "${originalName}" (${uploadedFile.size} bytes, ${uploadedFile.mimetype})`
  );

  try {
    console.log(`[Upload] PDF extraction started for "${originalName}".`);
    const { totalPages, pages } = await extractPagesFromPdf(uploadedFile.buffer);
    console.log(
      `[Upload] PDF extraction completed: ${pages.length}/${totalPages} readable pages.`
    );

    const chunks = chunkDocumentPages(pages, docId, originalName);
    console.log(`[Upload] Chunks generated: ${chunks.length} chunks.`);

    if (chunks.length === 0) {
      res.status(400).json({
        error: 'The PDF did not yield any text chunks to index.',
      });
      return;
    }

    console.log(`[Upload] Generating embeddings for ${chunks.length} chunks...`);
    const embeddings = await embedTexts(chunks.map((c) => c.text));
    console.log(`[Upload] Embeddings generated: ${embeddings.length} vectors.`);

    const storedChunks: StoredChunk[] = chunks.map((chunk, index) => ({
      ...chunk,
      embedding: embeddings[index],
    }));

    const documentRecord: DocumentRecord = {
      id: docId,
      name: originalName,
      fileSize: uploadedFile.size,
      totalPages,
      extractedPages: pages.length,
      chunkCount: storedChunks.length,
      uploadedAt: new Date().toISOString(),
    };

    vectorStore.addDocument(documentRecord, storedChunks);
    const totalChunks = vectorStore.getTotalChunks();
    console.log(
      `[Upload] Chunks stored successfully (total indexed chunks: ${totalChunks}).`
    );
    console.log(`[Upload] Upload completed for "${originalName}".`);

    res.status(201).json({
      document: documentRecord,
      totalChunks,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    console.error(`[Upload] Processing failed (${formatted.status}):`, formatted.message);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.delete('/api/documents/:id', (req: Request, res: Response) => {
  const rawId = req.params.id;
  const docId = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!docId || typeof docId !== 'string') {
    res.status(400).json({ error: 'Document ID is required.' });
    return;
  }

  const removed = vectorStore.deleteDocument(docId);
  if (!removed) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  res.json({
    documents: vectorStore.listDocuments(),
    totalChunks: vectorStore.getTotalChunks(),
  });
});

app.post('/api/documents/clear', (_req: Request, res: Response) => {
  vectorStore.clear();
  res.json({
    documents: [],
    totalChunks: 0,
  });
});

const ASK_TIMEOUT_MS = 45_000;

app.post('/api/ask', async (req: Request, res: Response) => {
  const body = req.body as { question?: unknown; documentId?: unknown };
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  const documentId =
    typeof body?.documentId === 'string' && body.documentId.trim().length > 0
      ? body.documentId.trim()
      : undefined;

  if (!question) {
    res.status(400).json({ error: 'Please enter a question.' });
    return;
  }

  if (question.length > 2000) {
    res.status(400).json({ error: 'Question is too long (maximum 2,000 characters).' });
    return;
  }

  const askController = new AbortController();
  const timeoutId = setTimeout(() => {
    askController.abort(new DOMException('Question request timed out.', 'TimeoutError'));
  }, ASK_TIMEOUT_MS);

  const onClientClose = () => {
    if (!res.writableEnded) {
      askController.abort(new DOMException('Client disconnected.', 'AbortError'));
    }
  };
  res.on('close', onClientClose);

  try {
    const result = await answerQuestion(question, documentId, askController.signal);
    if (!res.writableEnded) {
      res.json(result);
    }
  } catch (err) {
    if (res.writableEnded || res.headersSent) {
      return;
    }
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  } finally {
    clearTimeout(timeoutId);
    res.off('close', onClientClose);
  }
});

app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  console.error('[API Error]', message);
  res.status(500).json({ error: message });
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`KnowledgeLens AI server listening on http://0.0.0.0:${PORT}`);
  });
  // Allow up to 5 minutes for large multi-page PDF extraction & embedding
  server.requestTimeout = 300_000;
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
