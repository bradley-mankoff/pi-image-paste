import { AttachmentStore } from '../store/index.ts';
import { ImageAttachment } from '../store/types.ts';
export interface EditorCursor {
    line: number;
    col: number;
}
export interface PlaceholderAtCursor {
    attachment?: ImageAttachment;
    placeholder: string;
    line: number;
    start: number;
    end: number;
}
export declare function findPlaceholderAtCursor(store: AttachmentStore, lines: string[], cursor: EditorCursor, mode: "hover" | "backspace" | "delete"): PlaceholderAtCursor | undefined;
