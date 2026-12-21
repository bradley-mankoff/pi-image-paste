import type { ExtensionAPI, Theme } from "@earendil-works/pi-coding-agent";
import { Text, type Component } from "@earendil-works/pi-tui";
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

// One custom type names the submitted preview wherever pi draws it: the
// transcript-only preview entry on both the idle and busy paths, and the
// preview messages version 1.0.0 wrote into existing sessions, which the
// message renderer below still draws when such a session is reloaded.
const SUBMITTED_PREVIEW_CUSTOM_TYPE = "image-paste-preview";

// Pi's entry renderer registration for custom entries, which render in the
// chat transcript without entering the context the model reads. The pi
// types this fork builds against (0.74) do not name it yet, so the
// registration is taken through this local structural type and called only
// where pi provides it; a pi without entry renderers still loads the
// extension and simply draws no transcript-only preview.
type EntryRendererRegistration = (
  customType: string,
  renderer: (
    entry: { data?: ImagePastePreviewDetails },
    options: { expanded: boolean },
    theme: Theme,
  ) => Component | undefined,
) => void;

export function createImagePaste(config: ImagePasteConfig = {}): (pi: ExtensionAPI) => void {
  return (pi) => imagePaste(pi, config);
}

export default function imagePaste(pi: ExtensionAPI, config: ImagePasteConfig = {}): void {
  const resolvedConfig = resolveImagePasteConfig(config);
  const store = new AttachmentStore();
  let pendingPreview: ImageAttachment[] = [];
  let activeEditor: ImagePasteEditor | undefined;
  let unsubscribeTerminalInput: (() => void) | undefined;

  function attachmentsForPlaceholders(placeholders: string[]): ImageAttachment[] {
    return placeholders
      .map((placeholder) => store.get(placeholder))
      .filter((attachment): attachment is ImageAttachment => attachment !== undefined);
  }

  function placeholdersOf(attachments: ImageAttachment[]): string[] {
    return attachments.map((attachment) => attachment.placeholder);
  }

  // Draw the submitted preview for the attachments still in the store, in
  // the configured style, or draw nothing when none are left. Both the
  // preview message renderer and the transcript-only entry renderer draw
  // through here; the entry renderer alone falls back to the placeholder
  // text when the attachments have left the store.
  function submittedPreviewComponent(
    attachments: ImageAttachment[],
    options: { expanded: boolean },
    theme: Theme,
  ): Component | undefined {
    if (attachments.length === 0) return undefined;
    return new ImagePreviewMessage(
      attachments,
      {
        fallbackColor: (text: string) => theme.fg("muted", text),
        background: (text: string) => theme.bg("toolSuccessBg", text),
        title: (text: string) => theme.fg("toolTitle", theme.bold(text)),
        muted: (text: string) => theme.fg("muted", text),
      },
      { expanded: options.expanded, style: resolvedConfig.submittedPreviewStyle },
    );
  }

  pi.registerMessageRenderer<ImagePastePreviewDetails>(
    SUBMITTED_PREVIEW_CUSTOM_TYPE,
    (message, options, theme) =>
      submittedPreviewComponent(
        attachmentsForPlaceholders(message.details?.placeholders ?? []),
        options,
        theme,
      ),
  );

  const piWithEntryRenderer = pi as ExtensionAPI & {
    registerEntryRenderer?: EntryRendererRegistration;
  };
  piWithEntryRenderer.registerEntryRenderer?.(
    SUBMITTED_PREVIEW_CUSTOM_TYPE,
    (entry, options, theme) => {
      const placeholders = entry.data?.placeholders ?? [];
      const preview = submittedPreviewComponent(
        attachmentsForPlaceholders(placeholders),
        options,
        theme,
      );
      if (preview !== undefined) return preview;
      if (placeholders.length === 0) return undefined;
      // The attachments have left the store (a reload or shutdown cleared
      // it): draw the placeholder text alone, where the picture was.
      return new Text(theme.fg("muted", placeholders.join(", ")), 0, 0);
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

  // Write the submitted preview as a transcript-only entry carrying the
  // placeholders. A custom entry renders in the pane and never enters the
  // context the model reads; a custom message would reach the model as a
  // preview stub with no picture attached.
  function appendTranscriptOnlyPreviewEntry(attachments: ImageAttachment[]) {
    pi.appendEntry<ImagePastePreviewDetails>(SUBMITTED_PREVIEW_CUSTOM_TYPE, {
      placeholders: placeholdersOf(attachments),
    });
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
      // Queued steer/follow-up messages do not fire before_agent_start when
      // they are later delivered by the running agent, so write the
      // transcript-only preview entry now, alongside the queued message,
      // instead of queueing a preview message for a follow-up turn of its
      // own. The transformed input below still carries the picture pixels
      // to the model once, with the prompt text.
      appendTranscriptOnlyPreviewEntry(attachments);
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
    // The idle preview is written as the agent starts for the submitted
    // message, instead of at submit time: the idle path can wait for
    // before_agent_start, unlike a queued busy-path message.
    appendTranscriptOnlyPreviewEntry(pendingPreview);
    pendingPreview = [];
  });
}
