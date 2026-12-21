import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readClipboardImage } from "./clipboard/index.ts";
import { type ImagePasteConfig, resolveImagePasteConfig } from "./config.ts";
import { ImagePasteEditor } from "./editor/index.ts";
import { appendImagePathContext, imagesForText } from "./ingest/index.ts";
import { CursorImagePreviewWidget } from "./preview/cursor.ts";
import { ImagePreviewMessage } from "./preview/chat.ts";
import { AttachmentStore } from "./store/index.ts";
import { createImagePasteTerminalInputHandler } from "./terminal-input/index.ts";
import type { ImageAttachment, ImagePastePreviewDetails } from "./store/types.ts";

export * from "./mime.ts";
export * from "./store/types.ts";
export * from "./store/index.ts";
export * from "./optimize/limits.ts";
export * from "./optimize/index.ts";
export * from "./config.ts";
export * from "./ingest/index.ts";
export * from "./clipboard/index.ts";
export * from "./editor/index.ts";
export * from "./preview/chat.ts";
export * from "./preview/cursor.ts";
export * from "./terminal-input/index.ts";
export * from "./editor/paste.ts";
export * from "./editor/segmentation.ts";
export * from "./editor/placeholder.ts";

export function createImagePaste(config: ImagePasteConfig = {}): (pi: ExtensionAPI) => void {
  return (pi) => imagePaste(pi, config);
}

export default function imagePaste(pi: ExtensionAPI, config: ImagePasteConfig = {}): void {
  const resolvedConfig = resolveImagePasteConfig(config);
  const store = new AttachmentStore();
  let pendingPreview: ImageAttachment[] = [];
  let activeEditor: ImagePasteEditor | undefined;
  let unsubscribeTerminalInput: (() => void) | undefined;

  pi.registerMessageRenderer<ImagePastePreviewDetails>(
    "image-paste-preview",
    (message, options, theme) => {
      const placeholders = message.details?.placeholders ?? [];
      const attachments = store
        .list()
        .filter((attachment) => placeholders.includes(attachment.placeholder));
      if (attachments.length === 0) return undefined;
      return new ImagePreviewMessage(
        attachments,
        {
          fallbackColor: (text) => theme.fg("muted", text),
          background: (text) => theme.bg("toolSuccessBg", text),
          title: (text) => theme.fg("toolTitle", theme.bold(text)),
          muted: (text) => theme.fg("muted", text),
        },
        { expanded: options.expanded, style: resolvedConfig.submittedPreviewStyle },
      );
    },
  );

  pi.on("session_start", (_event, ctx) => {
    store.clear();
    pendingPreview = [];
    if (!ctx.hasUI) return;

    unsubscribeTerminalInput?.();
    unsubscribeTerminalInput = undefined;
    activeEditor?.clearCursorPreview();
    activeEditor = undefined;
    ctx.ui.setWidget("image-paste-cursor-preview", undefined, { placement: "aboveEditor" });

    if (!resolvedConfig.customEditor.enabled) {
      unsubscribeTerminalInput = ctx.ui.onTerminalInput(
        createImagePasteTerminalInputHandler({
          cwd: ctx.cwd,
          store,
          notify: (message) => ctx.ui.notify(message, "warning"),
        }),
      );
      return;
    }

    ctx.ui.setEditorComponent((tui, theme, keybindings) => {
      activeEditor = new ImagePasteEditor(tui, theme, keybindings, {
        cwd: ctx.cwd,
        store,
        notify: (message) => ctx.ui.notify(message, "warning"),
        deletePlaceholderAsBlock: resolvedConfig.customEditor.deletePlaceholderAsBlock,
        limits: resolvedConfig.limits,
        pasteClipboardImage: () => {
          const result = readClipboardImage();
          if (!result.ok) {
            if (result.reason !== "empty" && result.reason !== "unsupported-platform") {
              ctx.ui.notify("image-paste: clipboard image could not be attached", "warning");
            }
            return undefined;
          }
          return store.add({ ...result.image, optimized: false });
        },
        setCursorPreview: (attachment) => {
          if (!resolvedConfig.customEditor.showImagePreview) return;
          ctx.ui.setWidget(
            "image-paste-cursor-preview",
            attachment
              ? (_tui, widgetTheme) =>
                  new CursorImagePreviewWidget(attachment, {
                    title: (text) => widgetTheme.fg("accent", text),
                    muted: (text) => widgetTheme.fg("muted", text),
                    accent: (text) => widgetTheme.fg("accent", text),
                  })
              : undefined,
            { placement: "aboveEditor" },
          );
        },
      });
      return activeEditor;
    });
  });

  pi.on("session_shutdown", (_event, ctx) => {
    pendingPreview = [];
    if (ctx.hasUI) {
      unsubscribeTerminalInput?.();
      unsubscribeTerminalInput = undefined;
      activeEditor?.clearCursorPreview();
      activeEditor = undefined;
      ctx.ui.setWidget("image-paste-cursor-preview", undefined, { placement: "aboveEditor" });
      ctx.ui.setEditorComponent(undefined);
    }
    store.clear();
  });

  function previewMessage(attachments: ImageAttachment[]) {
    const placeholders = attachments.map((attachment) => attachment.placeholder);
    return {
      customType: "image-paste-preview",
      content: `(attachment preview: ${placeholders.join(", ")})`,
      display: true,
      details: { placeholders },
    };
  }

  pi.on("input", async (event, ctx) => {
    if (event.source === "extension") return { action: "continue" as const };
    if (ctx.hasUI) {
      activeEditor?.clearCursorPreview();
    }

    const attachments = store.matchingPlaceholders(event.text);
    if (attachments.length === 0) return { action: "continue" as const };

    if (ctx.isIdle()) {
      pendingPreview = attachments;
    } else {
      // Queued steer/follow-up messages do not fire before_agent_start when they are
      // later delivered by the running agent, so enqueue the preview alongside them now.
      pi.sendMessage(previewMessage(attachments), { deliverAs: "followUp" });
    }

    // Await any pending background optimizations from ingest
    await Promise.all(
      attachments
        .map((a) => a.optimizationComplete)
        .filter((p): p is Promise<void> => p !== undefined),
    );
    const images = imagesForText(store, event.text, event.images);
    const text = resolvedConfig.includeImagePathsInPrompt
      ? appendImagePathContext(event.text, attachments)
      : event.text;

    return {
      action: "transform" as const,
      text,
      images,
    };
  });

  pi.on("before_agent_start", () => {
    if (pendingPreview.length === 0) return;
    const message = previewMessage(pendingPreview);
    pendingPreview = [];
    return { message };
  });
}
