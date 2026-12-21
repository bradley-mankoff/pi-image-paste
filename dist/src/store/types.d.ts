import { ImageDimensions } from '@earendil-works/pi-tui';
import { SupportedImageMimeType } from '../mime.ts';
export type { SupportedImageMimeType } from '../mime.ts';
export declare const MAX_IMAGE_BYTES: number;
export interface ImageAttachment {
    id: number;
    placeholder: string;
    originalPath: string;
    mimeType: SupportedImageMimeType;
    data: string;
    dimensions?: ImageDimensions;
    createdAt: number;
    optimized: boolean;
    originalBytes?: number;
    finalBytes?: number;
    optimizeActions?: string[];
    optimizationComplete?: Promise<void>;
}
export interface LoadedImage {
    originalPath: string;
    mimeType: SupportedImageMimeType;
    data: string;
    dimensions?: ImageDimensions;
}
export interface ImagePasteImageContent {
    type: "image";
    mimeType: string;
    data: string;
}
export type LoadImageResult = {
    ok: true;
    image: LoadedImage;
} | {
    ok: false;
    reason: "missing" | "not-file" | "too-large" | "unsupported" | "read-error";
    path: string;
};
export interface ImagePastePreviewDetails {
    placeholders: string[];
}
export declare const EXTENSION_NAME = "image-paste";
