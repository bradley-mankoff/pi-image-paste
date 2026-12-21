import { existsSync, readFileSync, statSync } from "node:fs";
import { getImageDimensions } from "@earendil-works/pi-tui";
import { detectImageMimeType } from "../mime.ts";
import type { SupportedImageMimeType } from "../store/types.ts";
import type { LoadImageResult } from "../store/types.ts";
import { MAX_IMAGE_BYTES } from "../store/types.ts";
import { resolveImagePath } from "./path-parser.ts";

export function dimensionsForImage(data: string, mimeType: SupportedImageMimeType) {
  return getImageDimensions(data, mimeType) ?? undefined;
}

export function loadImageFromPath(
  inputPath: string,
  cwd: string,
  maxBytes = MAX_IMAGE_BYTES,
): LoadImageResult {
  const path = resolveImagePath(inputPath, cwd);
  try {
    if (!existsSync(path)) return { ok: false, reason: "missing", path };
    const stat = statSync(path);
    if (!stat.isFile()) return { ok: false, reason: "not-file", path };
    if (stat.size > maxBytes) return { ok: false, reason: "too-large", path };

    const data = readFileSync(path);
    const mimeType = detectImageMimeType(data);
    if (!mimeType) return { ok: false, reason: "unsupported", path };

    const base64Data = data.toString("base64");
    return {
      ok: true,
      image: {
        originalPath: path,
        mimeType,
        data: base64Data,
        dimensions: dimensionsForImage(base64Data, mimeType),
      },
    };
  } catch {
    return { ok: false, reason: "read-error", path };
  }
}
