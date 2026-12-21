export interface OptimizeLimits {
  maxImageBytes: number;
  maxDimension: number;
  jpegQualityLadder: number[];
  shrinkLadder: number[];
}

export const DEFAULT_LIMITS: OptimizeLimits = {
  maxImageBytes: 2 * 1024 * 1024,
  maxDimension: 8000,
  jpegQualityLadder: [95, 90, 85, 80, 70, 60],
  shrinkLadder: [6000, 4000, 3000, 2000],
};

export const ANTHROPIC_MAX_DIMENSION = 8000;
