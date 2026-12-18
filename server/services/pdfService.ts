import path from 'path';
import { pathToFileURL } from 'url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PageContent } from '../types.ts';

export interface PdfExtractionResult {
  totalPages: number;
  pages: PageContent[];
}

export class PdfValidationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'PdfValidationError';
    this.statusCode = statusCode;
  }
}

const PDFJS_ROOT = path.resolve(process.cwd(), 'node_modules', 'pdfjs-dist');
const CMAP_URL = pathToFileURL(path.join(PDFJS_ROOT, 'cmaps')).href + '/';
const STANDARD_FONT_URL =
  pathToFileURL(path.join(PDFJS_ROOT, 'standard_fonts')).href + '/';

export function isPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

/**
 * Extracts readable text page-by-page from a PDF Buffer so every chunk
 * retains its exact source page number. Throws PdfValidationError (HTTP 400)
 * for invalid, corrupt, password-protected, or empty/image-only PDFs.
 */
export async function extractPagesFromPdf(buffer: Buffer): Promise<PdfExtractionResult> {
  if (!isPdfBuffer(buffer)) {
    throw new PdfValidationError(
      'The uploaded file is not a valid PDF document (missing %PDF- header).'
    );
  }

  const uint8Array = new Uint8Array(buffer);
  const loadingTask = pdfjsLib.getDocument({
    data: uint8Array,
    cMapUrl: CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: STANDARD_FONT_URL,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  let pdfDocument: Awaited<typeof loadingTask.promise>;
  try {
    pdfDocument = await loadingTask.promise;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    if (rawMsg.toLowerCase().includes('password')) {
      throw new PdfValidationError(
        'This PDF is password-protected. Please upload an unlocked PDF document.'
      );
    }
    throw new PdfValidationError(
      'Could not read this PDF file. It appears corrupted or uses an invalid PDF structure.'
    );
  }

  const totalPages = pdfDocument.numPages;
  if (totalPages <= 0) {
    if (typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy();
    }
    throw new PdfValidationError('The uploaded PDF contains zero pages.');
  }

  const pages: PageContent[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      const page = await pdfDocument.getPage(pageNumber);
      const textContent = await page.getTextContent();

      const parts: string[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string') {
          const text = item.str;
          if (text.length > 0) {
            parts.push(text);
          }
          if ('hasEOL' in item && item.hasEOL) {
            parts.push('\n');
          } else {
            parts.push(' ');
          }
        }
      }

      const normalizedText = parts
        .join('')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (normalizedText.length > 0) {
        pages.push({
          pageNumber,
          text: normalizedText,
        });
      }
    }
  } catch (err) {
    if (err instanceof PdfValidationError) throw err;
    throw new PdfValidationError(
      'Failed to extract text from this PDF because one or more pages are malformed.'
    );
  } finally {
    if (typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy();
    }
  }

  if (pages.length === 0) {
    throw new PdfValidationError(
      'No readable text could be extracted from this PDF. It may be a scanned image-only PDF without an embedded text layer.'
    );
  }

  return { totalPages, pages };
}
