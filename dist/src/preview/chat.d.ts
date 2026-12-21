import { Component, ImageTheme } from '@earendil-works/pi-tui';
import { ImageAttachment } from '../store/types.ts';
export declare function formatAttachmentLine(attachment: ImageAttachment, width: number, style: (text: string) => string): string;
export type ImagePreviewMessageStyle = "raw" | "collapsible";
interface ImagePreviewMessageTheme extends ImageTheme {
    background?: (text: string) => string;
    title?: (text: string) => string;
    muted?: (text: string) => string;
}
export declare class ImagePreviewMessage implements Component {
    private readonly attachments;
    private readonly theme;
    private readonly options;
    private readonly images;
    constructor(attachments: ImageAttachment[], theme: ImagePreviewMessageTheme, options?: {
        expanded?: boolean;
        style?: ImagePreviewMessageStyle;
    });
    invalidate(): void;
    render(width: number): string[];
    private renderRaw;
    private renderCollapsible;
}
export {};
