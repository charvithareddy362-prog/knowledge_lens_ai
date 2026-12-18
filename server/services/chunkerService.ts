import type { DocumentChunk, PageContent } from '../types.ts';

/**
 * Splits extracted PDF pages into overlapping chunks while preserving
 * the originating document ID, filename, and page number on every chunk.
 * Overlap boundaries snap to complete word boundaries so chunks never
 * begin mid-word and no text is lost between consecutive chunks.
 */
export function chunkDocumentPages(
  pages: PageContent[],
  docId: string,
  docName: string,
  chunkSize = 750,
  overlap = 140
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const cleanText = page.text.replace(/\s+/g, ' ').trim();
    if (!cleanText) continue;

    if (cleanText.length <= chunkSize) {
      chunks.push({
        id: `${docId}-p${page.pageNumber}-c${chunkIndex}`,
        docId,
        docName,
        pageNumber: page.pageNumber,
        chunkIndex,
        text: cleanText,
      });
      chunkIndex++;
      continue;
    }

    let start = 0;
    while (start < cleanText.length) {
      let end = Math.min(start + chunkSize, cleanText.length);

      if (end < cleanText.length) {
        // Prefer breaking at a sentence boundary, then fallback to whitespace
        const windowText = cleanText.slice(start, end);
        const lastSentenceEnd = Math.max(
          windowText.lastIndexOf('. '),
          windowText.lastIndexOf('? '),
          windowText.lastIndexOf('! ')
        );

        if (lastSentenceEnd > chunkSize * 0.5) {
          end = start + lastSentenceEnd + 1;
        } else {
          const lastSpace = windowText.lastIndexOf(' ');
          if (lastSpace > chunkSize * 0.4) {
            end = start + lastSpace;
          }
        }
      }

      const slice = cleanText.slice(start, end).trim();
      if (slice.length >= 25 || chunks.length === 0) {
        chunks.push({
          id: `${docId}-p${page.pageNumber}-c${chunkIndex}`,
          docId,
          docName,
          pageNumber: page.pageNumber,
          chunkIndex,
          text: slice,
        });
        chunkIndex++;
      }

      if (end >= cleanText.length) break;

      const rawNextStart = Math.max(start + 1, end - overlap);
      let nextStart = rawNextStart;

      // Snap overlap start to a whole word boundary without losing text (nextStart <= end)
      if (rawNextStart > 0 && !/\s/.test(cleanText[rawNextStart - 1])) {
        const spaceBefore = cleanText.lastIndexOf(' ', rawNextStart);
        if (spaceBefore > start) {
          nextStart = spaceBefore + 1;
        } else {
          const spaceAfter = cleanText.indexOf(' ', rawNextStart);
          if (spaceAfter !== -1 && spaceAfter + 1 < end) {
            nextStart = spaceAfter + 1;
          }
        }
      }

      // Skip any leading whitespace at the chosen boundary
      while (nextStart < end && /\s/.test(cleanText[nextStart])) {
        nextStart++;
      }

      start = nextStart > start && nextStart < end ? nextStart : end;
    }
  }

  return chunks;
}
