import { AttachmentStore } from '../store/index.ts';
export declare const PLACEHOLDER_REGEX: RegExp;
export declare const PASTE_MARKER_REGEX: RegExp;
export declare const baseSegmenter: Intl.Segmenter;
export interface AtomicSpan {
    start: number;
    end: number;
}
export declare function atomicSpansForText(text: string, validPasteIds: Set<number>): AtomicSpan[];
export declare function segmentTextWithAtomicImages(text: string, _store: AttachmentStore, validPasteIds?: Set<number>): Intl.SegmentData[];
