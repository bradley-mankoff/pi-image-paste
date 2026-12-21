export declare const PASTE_START = "\u001B[200~";
export declare const PASTE_END = "\u001B[201~";
export declare class PasteBuffer {
    static PASTE_START: string;
    static PASTE_END: string;
    private buffer;
    isPending(): boolean;
    feed(data: string): {
        prefix: string;
        content: string;
        remaining: string;
        wasBuffered: boolean;
    } | null;
    reset(): void;
}
