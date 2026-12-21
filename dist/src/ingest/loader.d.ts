import { SupportedImageMimeType, LoadImageResult } from '../store/types.ts';
export declare function dimensionsForImage(data: string, mimeType: SupportedImageMimeType): import('@earendil-works/pi-tui').ImageDimensions | undefined;
export declare function loadImageFromPath(inputPath: string, cwd: string, maxBytes?: number): LoadImageResult;
