export type SupportedImageMimeType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";
export declare function detectImageMimeType(bytes: Uint8Array): SupportedImageMimeType | undefined;
