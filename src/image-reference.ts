export type ImageAction = "open" | "paint" | "copy" | "cut" | "delete";

export interface ImageThumbnail {
    version: string;
    source?: string;
    ratio?: number;
}
export interface ImageStorage {
    temporaryBytes: number;
    savedBytes: number;
    cleanableBytes: number;
}

export const imageTokenPattern = () => /\[\[textify-image:(file|clip):([^\s\[\]]+)\]\]/g;
export const clipboardImageId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const supportedImagePath = /\.(?:png|jpe?g|webp|gif|bmp|ico)$/i;
export const fileImageToken = (path: string) => "[[textify-image:file:" + encodeURIComponent(path) + "]]";
export const clipboardImageToken = (id: string) => "[[textify-image:clip:" + id + "]]";

export function referencedClipboardImages(text: string) {
    return [...text.matchAll(imageTokenPattern())]
        .filter(match => match[1] === "clip" && clipboardImageId.test(match[2]))
        .map(match => match[2]);
}
