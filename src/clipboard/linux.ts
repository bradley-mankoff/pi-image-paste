import { spawnSync } from "node:child_process";
import { detectImageMimeType } from "../mime.ts";
import { dimensionsForImage } from "../ingest/loader.ts";
import type { LoadedImage } from "../store/types.ts";

export type ClipboardImageResult =
  | { ok: true; image: LoadedImage }
  | {
      ok: false;
      reason: "empty" | "unsupported-platform" | "too-large" | "unsupported" | "read-error";
      detail?: string;
    };

export function readLinuxClipboardImage(maxBytes: number): ClipboardImageResult {
  const tools = [
    { cmd: "wl-paste", args: ["--type", "image/png"] },
    { cmd: "xclip", args: ["-selection", "clipboard", "-t", "image/png", "-o"] },
  ];

  for (const tool of tools) {
    const result = spawnSync(tool.cmd, tool.args, {
      timeout: 3000,
      encoding: "buffer",
      maxBuffer: 64 * 1024 * 1024,
    });
    if (result.error) continue;
    if (result.status !== 0) continue;
    if (!result.stdout || result.stdout.length === 0) continue;

    const bytes = result.stdout;
    if (bytes.length > maxBytes) return { ok: false, reason: "too-large" };

    const mimeType = detectImageMimeType(bytes);
    if (!mimeType) continue;

    const data = bytes.toString("base64");
    return {
      ok: true,
      image: {
        originalPath: "clipboard.png",
        mimeType,
        data,
        dimensions: dimensionsForImage(data, mimeType),
      },
    };
  }

  return { ok: false, reason: "unsupported-platform" };
}
