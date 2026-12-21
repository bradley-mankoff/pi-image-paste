import { SupportedImageMimeType } from '../mime.ts';
import { OptimizeLimits } from './limits.ts';
export interface OptimizeResult {
    data: string;
    mimeType: SupportedImageMimeType;
    originalBytes: number;
    finalBytes: number;
    originalDim?: {
        width: number;
        height: number;
    };
    finalDim?: {
        width: number;
        height: number;
    };
    actions: string[];
    changed: boolean;
}
export declare function optimizeImageBytes(input: Buffer, mime: SupportedImageMimeType, limits?: OptimizeLimits): Promise<OptimizeResult>;
export declare function formatBytes(bytes: number): string;
