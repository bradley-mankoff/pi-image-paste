import { OptimizeLimits } from './optimize/limits.ts';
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
export declare const DEFAULT_IMAGE_PASTE_CONFIG: ResolvedImagePasteConfig;
export declare function resolveImagePasteConfig(config?: ImagePasteConfig): ResolvedImagePasteConfig;
