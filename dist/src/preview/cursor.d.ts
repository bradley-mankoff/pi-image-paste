import { Component } from '@earendil-works/pi-tui';
import { ImageAttachment } from '../store/types.ts';
interface CursorPreviewTheme {
    title: (text: string) => string;
    muted: (text: string) => string;
    accent: (text: string) => string;
}
export declare class CursorImagePreviewWidget implements Component {
    private attachment;
    private readonly theme;
    private image;
    constructor(attachment: ImageAttachment, theme: CursorPreviewTheme);
    render(width: number): string[];
    invalidate(): void;
    private headerLine;
    private createImage;
    private constrainedImageWidth;
}
export {};
