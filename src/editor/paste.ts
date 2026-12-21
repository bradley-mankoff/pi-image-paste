export const PASTE_START = "\x1b[200~";
export const PASTE_END = "\x1b[201~";

export class PasteBuffer {
  static PASTE_START = PASTE_START;
  static PASTE_END = PASTE_END;

  private buffer: string | undefined;

  isPending(): boolean {
    return this.buffer !== undefined;
  }

  feed(
    data: string,
  ): { prefix: string; content: string; remaining: string; wasBuffered: boolean } | null {
    const wasBuffered = this.buffer !== undefined;

    if (this.buffer === undefined) {
      const start = data.indexOf(PASTE_START);
      if (start === -1) return null;

      const prefix = data.slice(0, start);
      this.buffer = data.slice(start + PASTE_START.length);

      if (!this.buffer.includes(PASTE_END)) {
        if (prefix) {
          return { prefix, content: "", remaining: "", wasBuffered };
        }
        return null;
      }
    } else {
      this.buffer += data;
      if (!this.buffer.includes(PASTE_END)) {
        return null;
      }
    }

    const end = this.buffer.indexOf(PASTE_END);
    const content = this.buffer.slice(0, end);
    const remaining = this.buffer.slice(end + PASTE_END.length);
    this.buffer = undefined;

    return { prefix: "", content, remaining, wasBuffered };
  }

  reset(): void {
    this.buffer = undefined;
  }
}
