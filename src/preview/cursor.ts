import {
  getCellDimensions,
  Image,
  truncateToWidth,
  visibleWidth,
  type Component,
} from "@earendil-works/pi-tui";
import type { ImageAttachment } from "../store/types.ts";

function formatAttachmentLine(
  attachment: ImageAttachment,
  width: number,
  style: (text: string) => string,
): string {
  const maxWidth = Math.max(1, width);
  const line = style(`Attached ${attachment.placeholder} ${attachment.originalPath}`);
  return visibleWidth(line) > maxWidth ? truncateToWidth(line, maxWidth, "") : line;
}

interface CursorPreviewTheme {
  title: (text: string) => string;
  muted: (text: string) => string;
  accent: (text: string) => string;
}

export class CursorImagePreviewWidget implements Component {
  private image: Image;

  constructor(
    private attachment: ImageAttachment,
    private readonly theme: CursorPreviewTheme,
  ) {
    this.image = this.createImage(attachment);
  }

  render(width: number): string[] {
    const imageWidth = this.constrainedImageWidth(width);
    this.image = this.createImage(this.attachment, imageWidth);
    return [this.headerLine(width), ...this.image.render(imageWidth + 2)];
  }

  invalidate(): void {
    this.image.invalidate();
  }

  private headerLine(width: number): string {
    return formatAttachmentLine(this.attachment, width, this.theme.title);
  }

  private createImage(attachment: ImageAttachment, maxWidthCells = 60): Image {
    return new Image(
      attachment.data,
      attachment.mimeType,
      { fallbackColor: this.theme.accent },
      {
        maxWidthCells,
        filename: attachment.placeholder,
      },
      attachment.dimensions,
    );
  }

  private constrainedImageWidth(width: number): number {
    const maxWidth = Math.max(1, Math.min(60, width - 2));
    const maxRows = 14;
    const dimensions = this.attachment.dimensions;
    if (!dimensions || dimensions.widthPx <= 0 || dimensions.heightPx <= 0) return maxWidth;

    const cell = getCellDimensions();
    const widthForMaxRows = Math.floor(
      (maxRows * cell.heightPx * dimensions.widthPx) / (dimensions.heightPx * cell.widthPx),
    );
    return Math.max(1, Math.min(maxWidth, widthForMaxRows));
  }
}
