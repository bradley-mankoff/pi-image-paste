import type { SupportedImageMimeType } from "../mime.ts";
import type { OptimizeLimits } from "./limits.ts";
import { DEFAULT_LIMITS } from "./limits.ts";
import { getNapiImage } from "./napi-image.ts";

export interface OptimizeResult {
  data: string; // base64
  mimeType: SupportedImageMimeType;
  originalBytes: number;
  finalBytes: number;
  originalDim?: { width: number; height: number };
  finalDim?: { width: number; height: number };
  actions: string[];
  changed: boolean;
}

export async function optimizeImageBytes(
  input: Buffer,
  mime: SupportedImageMimeType,
  limits: OptimizeLimits = DEFAULT_LIMITS,
): Promise<OptimizeResult> {
  const originalBytes = input.length;
  const noop = (): OptimizeResult => ({
    data: input.toString("base64"),
    mimeType: mime,
    originalBytes,
    finalBytes: originalBytes,
    actions: [],
    changed: false,
  });

  // Fast path: already under both limits.
  if (originalBytes <= limits.maxImageBytes) {
    if (originalBytes <= 256 * 1024) return noop();
  }

  const napi = await getNapiImage();
  if (!napi) return noop();

  try {
    let transformer = new napi.Transformer(input);
    const meta = transformer.metadataSync();
    const origW = meta.width ?? 0;
    const origH = meta.height ?? 0;
    if (!origW || !origH) return noop();

    const actions: string[] = [];
    const originalDim = { width: origW, height: origH };

    // Step 1: respect maxDimension cap (resize, do not crop).
    let workW = origW;
    let workH = origH;
    if (workW > limits.maxDimension || workH > limits.maxDimension) {
      const resized = transformer.resize({
        width: limits.maxDimension,
        height: limits.maxDimension,
        fit: napi.ResizeFit.Inside,
      }).pngSync();
      transformer = new napi.Transformer(resized);
      const m = transformer.metadataSync();
      workW = m.width ?? workW;
      workH = m.height ?? workH;
      actions.push(`resize to ${workW}x${workH} (${limits.maxDimension}px cap)`);
    }

    // Step 2: bytes within limit? done.
    const pngBuf = transformer.pngSync();
    const currentBytes = pngBuf.length;
    if (currentBytes <= limits.maxImageBytes && actions.length === 0) return noop();
    if (currentBytes <= limits.maxImageBytes) {
      return {
        data: pngBuf.toString("base64"),
        mimeType: "image/png",
        originalBytes,
        finalBytes: pngBuf.length,
        originalDim,
        finalDim: { width: workW, height: workH },
        actions,
        changed: true,
      };
    }

    // Step 3: JPEG quality ladder.
    const outMime: SupportedImageMimeType = "image/jpeg";
    let attempt: Buffer;
    for (const q of limits.jpegQualityLadder) {
      attempt = transformer.jpegSync(q);
      if (attempt.length <= limits.maxImageBytes) {
        actions.push(`jpeg q=${q} → ${formatBytes(attempt.length)}`);
        return {
          data: attempt.toString("base64"),
          mimeType: outMime,
          originalBytes,
          finalBytes: attempt.length,
          originalDim,
          finalDim: { width: workW, height: workH },
          actions,
          changed: true,
        };
      }
    }
    actions.push(
      `jpeg q=${limits.jpegQualityLadder[limits.jpegQualityLadder.length - 1]} still ${formatBytes(attempt!.length)} — shrinking`,
    );

    // Step 4: shrink the long edge and retry quality ladder each step.
    for (const longEdge of limits.shrinkLadder) {
      if (Math.max(workW, workH) <= longEdge) continue;
      const resized = transformer.resize({
        width: longEdge,
        height: longEdge,
        fit: napi.ResizeFit.Inside,
      }).pngSync();
      transformer = new napi.Transformer(resized);
      const m = transformer.metadataSync();
      const newW = m.width ?? workW;
      const newH = m.height ?? workH;
      for (const q of limits.jpegQualityLadder) {
        attempt = transformer.jpegSync(q);
        if (attempt.length <= limits.maxImageBytes) {
          actions.push(`resize ${newW}x${newH} + jpeg q=${q} → ${formatBytes(attempt.length)}`);
          return {
            data: attempt.toString("base64"),
            mimeType: outMime,
            originalBytes,
            finalBytes: attempt.length,
            originalDim,
            finalDim: { width: newW, height: newH },
            actions,
            changed: true,
          };
        }
      }
      workW = newW;
      workH = newH;
    }

    // Give up — return last attempt anyway; pi will at least try.
    actions.push(`final ${formatBytes(attempt!.length)} — over limit`);
    return {
      data: attempt!.toString("base64"),
      mimeType: outMime,
      originalBytes,
      finalBytes: attempt!.length,
      originalDim,
      finalDim: { width: workW, height: workH },
      actions,
      changed: true,
    };
  } catch {
    return noop();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)}MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${bytes}B`;
}
