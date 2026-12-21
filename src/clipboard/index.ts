import type { LoadedImage } from "../store/types.ts";
import { MAX_IMAGE_BYTES } from "../store/types.ts";
import { readLinuxClipboardImage } from "./linux.ts";
import { readMacOSClipboardImage } from "./macos.ts";
import { readWindowsClipboardImage, isWSL } from "./windows.ts";

export type ClipboardImageResult =
  | { ok: true; image: LoadedImage }
  | {
      ok: false;
      reason: "empty" | "unsupported-platform" | "too-large" | "unsupported" | "read-error";
      detail?: string;
    };

export function readClipboardImage(maxBytes = MAX_IMAGE_BYTES): ClipboardImageResult {
  if (process.platform === "darwin") return readMacOSClipboardImage(maxBytes);
  if (process.platform === "win32") return readWindowsClipboardImage(maxBytes);
  if (process.platform === "linux") {
    if (isWSL()) return readWindowsClipboardImage(maxBytes);
    return readLinuxClipboardImage(maxBytes);
  }
  return { ok: false, reason: "unsupported-platform" };
}
