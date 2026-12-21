import type { OptimizeLimits } from "./optimize/limits.ts";
import { DEFAULT_LIMITS } from "./optimize/limits.ts";

export type SubmittedPreviewStyle = "raw" | "collapsible";

export interface ImagePasteConfig {
  /** How submitted attachment previews render in chat history. */
  submittedPreviewStyle?: SubmittedPreviewStyle;
  /** Append local image paths to the submitted prompt so the agent can manipulate the source files. */
  includeImagePathsInPrompt?: boolean;
  /** Configure image optimization limits. */
  limits?: Partial<OptimizeLimits>;
  customEditor?: {
    /** Replace pi's input editor to enable inline image UX features. */
    enabled?: boolean;
    /** Show an image preview above the input while the cursor is inside an image placeholder. */
    showImagePreview?: boolean;
    /** Treat image placeholders as atomic blocks for backspace/delete. */
    deletePlaceholderAsBlock?: boolean;
  };
}

export interface ResolvedImagePasteConfig {
  submittedPreviewStyle: SubmittedPreviewStyle;
  includeImagePathsInPrompt: boolean;
  limits: OptimizeLimits;
  customEditor: {
    enabled: boolean;
    showImagePreview: boolean;
    deletePlaceholderAsBlock: boolean;
  };
}

export const DEFAULT_IMAGE_PASTE_CONFIG: ResolvedImagePasteConfig = {
  submittedPreviewStyle: "raw",
  includeImagePathsInPrompt: false,
  limits: DEFAULT_LIMITS,
  customEditor: {
    enabled: true,
    showImagePreview: true,
    deletePlaceholderAsBlock: true,
  },
};

export function resolveImagePasteConfig(config: ImagePasteConfig = {}): ResolvedImagePasteConfig {
  return {
    submittedPreviewStyle:
      config.submittedPreviewStyle ?? DEFAULT_IMAGE_PASTE_CONFIG.submittedPreviewStyle,
    includeImagePathsInPrompt:
      config.includeImagePathsInPrompt ?? DEFAULT_IMAGE_PASTE_CONFIG.includeImagePathsInPrompt,
    limits: {
      ...DEFAULT_IMAGE_PASTE_CONFIG.limits,
      ...config.limits,
    },
    customEditor: {
      enabled: config.customEditor?.enabled ?? DEFAULT_IMAGE_PASTE_CONFIG.customEditor.enabled,
      showImagePreview:
        config.customEditor?.showImagePreview ??
        DEFAULT_IMAGE_PASTE_CONFIG.customEditor.showImagePreview,
      deletePlaceholderAsBlock:
        config.customEditor?.deletePlaceholderAsBlock ??
        DEFAULT_IMAGE_PASTE_CONFIG.customEditor.deletePlaceholderAsBlock,
    },
  };
}
