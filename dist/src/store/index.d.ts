import { ImageAttachment } from './types.ts';
export declare class AttachmentStore {
    private nextId;
    private readonly attachments;
    clear(): void;
    list(): ImageAttachment[];
    add(input: Omit<ImageAttachment, "id" | "placeholder" | "createdAt">): ImageAttachment;
    get(placeholder: string): ImageAttachment | undefined;
    matchingPlaceholders(text: string): ImageAttachment[];
}
