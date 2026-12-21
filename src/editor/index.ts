import { CustomEditor, type KeybindingsManager } from "@earendil-works/pi-coding-agent";
import type { EditorTheme, TUI } from "@earendil-works/pi-tui";
import { describeReject, replaceImagePathsInText } from "../ingest/index.ts";
import type { AttachmentStore } from "../store/index.ts";
import type { ImageAttachment } from "../store/types.ts";
import { findPlaceholderAtCursor } from "./placeholder.ts";
import { PasteBuffer } from "./paste.ts";
import { PLACEHOLDER_REGEX, segmentTextWithAtomicImages } from "./segmentation.ts";

interface EditorSegmentationAccess {
  segment?: (text: string) => Iterable<Intl.SegmentData>;
  pastes?: Map<number, string>;
}

interface EditorStateAccess {
  state: { lines: string[]; cursorLine: number; cursorCol: number };
  pushUndoSnapshot?: () => void;
  setCursorCol?: (col: number) => void;
  lastAction?: unknown;
  historyIndex?: number;
}

export class ImagePasteEditor extends CustomEditor {
  private editorPasteBuffer = new PasteBuffer();
  private activePreviewPlaceholder: string | undefined;

  constructor(
    tui: TUI,
    theme: EditorTheme,
    private readonly imagePasteKeybindings: KeybindingsManager,
    private readonly options: {
      cwd: string;
      store: AttachmentStore;
      notify: (message: string) => void;
      deletePlaceholderAsBlock: boolean;
      setCursorPreview: (attachment: ImageAttachment | undefined) => void;
      pasteClipboardImage?: () =>
        | Promise<ImageAttachment | undefined>
        | ImageAttachment
        | undefined;
      limits?: import("../optimize/limits.ts").OptimizeLimits;
    },
  ) {
    super(tui, theme, imagePasteKeybindings);
    this.installAtomicImageSegmentation();
    this.onPasteImage = () => {
      void this.handlePasteClipboardImage();
    };
  }

  override insertTextAtCursor(text: string): void {
    const transformed = this.transform(text);
    super.insertTextAtCursor(transformed.replaced > 0 ? transformed.text : text);
    this.updateCursorPreview();
  }

  override handleInput(data: string): void {
    if (this.handleBracketedPaste(data)) return;
    if (this.handleAtomicPlaceholderNavigation(data)) return;
    if (this.options.deletePlaceholderAsBlock && this.handleAtomicPlaceholderDelete(data)) return;

    super.handleInput(data);
    this.updateCursorPreview();
  }

  clearCursorPreview(): void {
    this.activePreviewPlaceholder = undefined;
    this.options.setCursorPreview(undefined);
  }

  private installAtomicImageSegmentation(): void {
    const editor = this as unknown as EditorSegmentationAccess;
    editor.segment = (text: string) =>
      segmentTextWithAtomicImages(text, this.options.store, new Set(editor.pastes?.keys() ?? []));
  }

  private async handlePasteClipboardImage(): Promise<void> {
    const attachment = await this.options.pasteClipboardImage?.();
    if (!attachment) return;
    super.insertTextAtCursor(attachment.placeholder);
    this.updateCursorPreview();
    this.tui.requestRender();
  }

  private handleBracketedPaste(data: string): boolean {
    const parsed = this.editorPasteBuffer.feed(data);
    if (parsed === null) {
      if (this.editorPasteBuffer.isPending()) return true;
      return false;
    }

    const { prefix, content, remaining, wasBuffered } = parsed;

    const transformed = this.transform(content);
    if (transformed.replaced === 0) {
      super.handleInput(
        wasBuffered
          ? `${PasteBuffer.PASTE_START}${content}${PasteBuffer.PASTE_END}${remaining}`
          : data,
      );
      this.updateCursorPreview();
      return true;
    }

    if (prefix) super.handleInput(prefix);
    super.insertTextAtCursor(transformed.text);
    if (remaining) super.handleInput(remaining);
    this.updateCursorPreview();
    return true;
  }

  private handleAtomicPlaceholderNavigation(data: string): boolean {
    const isLeft = this.imagePasteKeybindings.matches(data, "tui.editor.cursorLeft");
    const isRight = this.imagePasteKeybindings.matches(data, "tui.editor.cursorRight");
    if (!isLeft && !isRight) return false;

    const line = this.getLines()[this.getCursor().line] ?? "";
    const cursor = this.getCursor();
    const matches = [...line.matchAll(PLACEHOLDER_REGEX)];
    const target = isRight
      ? matches.find(
          (match) => cursor.col >= match.index && cursor.col < match.index + match[0].length,
        )
      : matches.find(
          (match) => cursor.col > match.index && cursor.col <= match.index + match[0].length,
        );
    if (!target) return false;

    this.setCursor(target.index + (isRight ? target[0].length : 0));
    this.updateCursorPreview();
    this.tui.requestRender();
    return true;
  }

  private handleAtomicPlaceholderDelete(data: string): boolean {
    const isBackspace = this.imagePasteKeybindings.matches(data, "tui.editor.deleteCharBackward");
    const isDelete = this.imagePasteKeybindings.matches(data, "tui.editor.deleteCharForward");
    if (!isBackspace && !isDelete) return false;
    if (isDelete && this.getText().length === 0) return false;

    const target = findPlaceholderAtCursor(
      this.options.store,
      this.getLines(),
      this.getCursor(),
      isBackspace ? "backspace" : "delete",
    );
    if (!target) return false;

    this.deleteLineRange(target.line, target.start, target.end);
    this.updateCursorPreview();
    return true;
  }

  private setCursor(col: number): void {
    const editor = this as unknown as EditorStateAccess;
    if (editor.setCursorCol) {
      editor.setCursorCol(col);
    } else {
      editor.state.cursorCol = col;
    }
  }

  private deleteLineRange(lineIndex: number, start: number, end: number): void {
    const editor = this as unknown as EditorStateAccess;
    editor.pushUndoSnapshot?.();
    const line = editor.state.lines[lineIndex] ?? "";
    editor.state.lines[lineIndex] = line.slice(0, start) + line.slice(end);
    editor.state.cursorLine = lineIndex;
    this.setCursor(start);
    editor.lastAction = null;
    editor.historyIndex = -1;
    this.onChange?.(this.getText());
    this.tui.requestRender();
  }

  private transform(text: string): { text: string; replaced: number; accepted: ImageAttachment[] } {
    return replaceImagePathsInText(text, {
      cwd: this.options.cwd,
      store: this.options.store,
      onReject: (result) => describeReject(result, this.options.notify),
      limits: this.options.limits,
    });
  }

  private updateCursorPreview(): void {
    const target = findPlaceholderAtCursor(
      this.options.store,
      this.getLines(),
      this.getCursor(),
      "hover",
    );
    const nextPlaceholder = target?.attachment?.placeholder;
    if (nextPlaceholder === this.activePreviewPlaceholder) return;
    this.activePreviewPlaceholder = nextPlaceholder;
    this.options.setCursorPreview(target?.attachment);
  }
}
