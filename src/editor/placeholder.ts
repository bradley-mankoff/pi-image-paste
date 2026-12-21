import { PLACEHOLDER_REGEX } from "./segmentation.ts";
import type { AttachmentStore } from "../store/index.ts";
import type { ImageAttachment } from "../store/types.ts";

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

export function findPlaceholderAtCursor(
  store: AttachmentStore,
  lines: string[],
  cursor: EditorCursor,
  mode: "hover" | "backspace" | "delete",
): PlaceholderAtCursor | undefined {
  const line = lines[cursor.line] ?? "";
  for (const match of line.matchAll(PLACEHOLDER_REGEX)) {
    const placeholder = match[0];
    const start = match.index;
    const end = start + placeholder.length;
    const attachment = store.get(placeholder);
    if (!attachment && mode !== "hover") continue;

    if (mode === "hover" && cursor.col >= start && cursor.col < end) {
      return { attachment, placeholder, line: cursor.line, start, end };
    }
    if (mode === "backspace" && cursor.col > start && cursor.col <= end) {
      return { attachment, placeholder, line: cursor.line, start, end };
    }
    if (mode === "delete" && cursor.col >= start && cursor.col < end) {
      return { attachment, placeholder, line: cursor.line, start, end };
    }
  }
  return undefined;
}
