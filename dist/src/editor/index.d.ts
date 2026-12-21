import { CustomEditor, KeybindingsManager } from '@earendil-works/pi-coding-agent';
import { EditorTheme, TUI } from '@earendil-works/pi-tui';
import { AttachmentStore } from '../store/index.ts';
import { ImageAttachment } from '../store/types.ts';
export declare class ImagePasteEditor extends CustomEditor {
    private readonly imagePasteKeybindings;
    private readonly options;
    private editorPasteBuffer;
    private activePreviewPlaceholder;
    constructor(tui: TUI, theme: EditorTheme, imagePasteKeybindings: KeybindingsManager, options: {
        cwd: string;
        store: AttachmentStore;
        notify: (message: string) => void;
        deletePlaceholderAsBlock: boolean;
        setCursorPreview: (attachment: ImageAttachment | undefined) => void;
        pasteClipboardImage?: () => Promise<ImageAttachment | undefined> | ImageAttachment | undefined;
        limits?: import('../optimize/limits.ts').OptimizeLimits;
    });
    insertTextAtCursor(text: string): void;
    handleInput(data: string): void;
    clearCursorPreview(): void;
    private installAtomicImageSegmentation;
    private handlePasteClipboardImage;
    private handleBracketedPaste;
    private handleAtomicPlaceholderNavigation;
    private handleAtomicPlaceholderDelete;
    private setCursor;
    private deleteLineRange;
    private transform;
    private updateCursorPreview;
}
