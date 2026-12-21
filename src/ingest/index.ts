import { optimizeImageBytes } from "../optimize/index.ts";
import type { OptimizeLimits } from "../optimize/limits.ts";
import type { AttachmentStore } from "../store/index.ts";
import type { ImageAttachment, LoadImageResult, ImagePasteImageContent } from "../store/types.ts";
import { tryExtendBareToken } from "./extend-token.ts";
import { loadImageFromPath } from "./loader.ts";
import { tokenizePathLikeText } from "./path-parser.ts";

export function replaceImagePathsInText(
  text: string,
  options: {
    cwd: string;
    store: AttachmentStore;
    loadImage?: (path: string, cwd: string) => LoadImageResult;
    onReject?: (result: Exclude<LoadImageResult, { ok: true }>) => void;
    limits?: OptimizeLimits;
  },
): { text: string; replaced: number; accepted: ImageAttachment[] } {
  const tokens = tokenizePathLikeText(text);
  if (tokens.length === 0) return { text, replaced: 0, accepted: [] };

  let output = "";
  let cursor = 0;
  let replaced = 0;
  const accepted: ImageAttachment[] = [];
  const loadImage = options.loadImage ?? loadImageFromPath;

  for (const token of tokens) {
    if (token.start < cursor) continue;

    const extended = tryExtendBareToken(text, token, (path) => loadImage(path, options.cwd));
    if (!extended.result.ok) {
      if (extended.result.reason === "too-large") options.onReject?.(extended.result);
      continue;
    }

    const attachment = options.store.add({ ...extended.result.image, optimized: false });
    accepted.push(attachment);

    // Kick off async optimization fire-and-forget
    attachment.optimizationComplete = (async () => {
      try {
        const input = Buffer.from(attachment.data, "base64");
        const result = await optimizeImageBytes(input, attachment.mimeType, options.limits);
        if (result.changed) {
          attachment.data = result.data;
          attachment.mimeType = result.mimeType;
          if (result.finalDim) {
            attachment.dimensions = {
              widthPx: result.finalDim.width,
              heightPx: result.finalDim.height,
            };
          }
        }
        attachment.optimized = true;
        attachment.originalBytes = result.originalBytes;
        attachment.finalBytes = result.finalBytes;
        attachment.optimizeActions = result.actions;
      } catch {
        attachment.optimized = true;
      }
    })();

    output += text.slice(cursor, token.start) + attachment.placeholder;
    cursor = extended.end;
    replaced++;
  }

  if (replaced === 0) return { text, replaced: 0, accepted: [] };
  output += text.slice(cursor);
  return { text: output, replaced, accepted };
}

export function imagesForText(
  store: AttachmentStore,
  text: string,
  existing: ImagePasteImageContent[] = [],
): ImagePasteImageContent[] {
  return [
    ...existing,
    ...store.matchingPlaceholders(text).map((attachment) => ({
      type: "image" as const,
      mimeType: attachment.mimeType,
      data: attachment.data,
    })),
  ];
}

export function appendImagePathContext(text: string, attachments: ImageAttachment[]): string {
  if (attachments.length === 0) return text;
  const lines = attachments.map(
    (attachment) => `- ${attachment.placeholder}: ${attachment.originalPath}`,
  );
  return `${text}\n\nAttached image paths:\n${lines.join("\n")}`;
}

export function describeReject(
  result: Exclude<LoadImageResult, { ok: true }>,
  notify?: (message: string) => void,
): void {
  if (!notify) return;
  if (result.reason === "too-large") {
    notify(`image-paste: image is too large and was not attached: ${result.path}`);
  }
}
