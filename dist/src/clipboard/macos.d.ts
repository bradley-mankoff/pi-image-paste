import { LoadedImage } from '../store/types.ts';
export type ClipboardImageResult = {
    ok: true;
    image: LoadedImage;
} | {
    ok: false;
    reason: "empty" | "unsupported-platform" | "too-large" | "unsupported" | "read-error";
    detail?: string;
};
export declare function readMacOSClipboardImage(maxBytes: number): ClipboardImageResult;
