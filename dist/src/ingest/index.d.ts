import { OptimizeLimits } from '../optimize/limits.ts';
import { AttachmentStore } from '../store/index.ts';
import { ImageAttachment, LoadImageResult, ImagePasteImageContent } from '../store/types.ts';
export declare function replaceImagePathsInText(text: string, options: {
    cwd: string;
    store: AttachmentStore;
    loadImage?: (path: string, cwd: string) => LoadImageResult;
    onReject?: (result: Exclude<LoadImageResult, {
        ok: true;
    }>) => void;
    limits?: OptimizeLimits;
}): {
    text: string;
    replaced: number;
    accepted: ImageAttachment[];
};
export declare function imagesForText(store: AttachmentStore, text: string, existing?: ImagePasteImageContent[]): ImagePasteImageContent[];
export declare function appendImagePathContext(text: string, attachments: ImageAttachment[]): string;
export declare function describeReject(result: Exclude<LoadImageResult, {
    ok: true;
}>, notify?: (message: string) => void): void;
