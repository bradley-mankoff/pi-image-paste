import { AttachmentStore } from '../store/index.ts';
import { ImageAttachment, LoadImageResult } from '../store/types.ts';
export type TerminalInputResult = {
    consume?: boolean;
    data?: string;
} | undefined;
export declare function createImagePasteTerminalInputHandler(options: {
    cwd: string;
    store: AttachmentStore;
    notify?: (message: string) => void;
    onAccept?: (attachments: ImageAttachment[]) => void;
    loadImage?: (path: string, cwd: string) => LoadImageResult;
}): (data: string) => TerminalInputResult;
