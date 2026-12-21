import type { AttachmentStore } from "../store/index.ts";

export const PLACEHOLDER_REGEX = /\[#image \d+\]/g;
export const PASTE_MARKER_REGEX = /\[paste #(\d+)( (\+\d+ lines|\d+ chars))?\]/g;
export const baseSegmenter = new Intl.Segmenter();

export interface AtomicSpan {
  start: number;
  end: number;
}

export function atomicSpansForText(text: string, validPasteIds: Set<number>): AtomicSpan[] {
  const spans: AtomicSpan[] = [];

  for (const match of text.matchAll(PASTE_MARKER_REGEX)) {
    const id = Number.parseInt(match[1]!, 10);
    if (!validPasteIds.has(id)) continue;
    spans.push({ start: match.index, end: match.index + match[0].length });
  }

  for (const match of text.matchAll(PLACEHOLDER_REGEX)) {
    const placeholder = match[0];
    spans.push({ start: match.index, end: match.index + placeholder.length });
  }

  return spans.sort((a, b) => a.start - b.start || a.end - b.end);
}

export function segmentTextWithAtomicImages(
  text: string,
  _store: AttachmentStore,
  validPasteIds: Set<number> = new Set(),
): Intl.SegmentData[] {
  const spans = atomicSpansForText(text, validPasteIds);
  if (spans.length === 0) return [...baseSegmenter.segment(text)];

  const result: Intl.SegmentData[] = [];
  let spanIndex = 0;
  for (const segment of baseSegmenter.segment(text)) {
    while (spanIndex < spans.length && spans[spanIndex]!.end <= segment.index) spanIndex++;
    const span = spans[spanIndex];
    if (span && segment.index >= span.start && segment.index < span.end) {
      if (segment.index === span.start) {
        result.push({ segment: text.slice(span.start, span.end), index: span.start, input: text });
      }
      continue;
    }
    result.push(segment);
  }
  return result;
}
