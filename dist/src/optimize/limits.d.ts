export interface OptimizeLimits {
    maxImageBytes: number;
    maxDimension: number;
    jpegQualityLadder: number[];
    shrinkLadder: number[];
}
export declare const DEFAULT_LIMITS: OptimizeLimits;
export declare const ANTHROPIC_MAX_DIMENSION = 8000;
