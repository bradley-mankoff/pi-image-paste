import type { ImageDimensions } from "@earendil-works/pi-tui";
import type { SupportedImageMimeType } from "../mime.ts";
export type { SupportedImageMimeType } from "../mime.ts";

export const MAX_IMAGE_BYTES = 64 * 1024 * 1024;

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

export type LoadImageResult =
  | { ok: true; image: LoadedImage }
  | {
      ok: false;
      reason: "missing" | "not-file" | "too-large" | "unsupported" | "read-error";
      path: string;
    };

export interface ImagePastePreviewDetails {
  placeholders: string[];
}

export const EXTENSION_NAME = "image-paste";
