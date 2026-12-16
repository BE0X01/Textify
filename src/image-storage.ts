import { ClipboardItem, clipboard, nativeImage, shell } from "electron";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readdir, stat, lstat, unlink, writeFile } from "node:fs/promises";
import { basename, join, normalize } from "node:path";
import { constants } from "node:fs";
import { clipboardImageId, referencedClipboardImages, supportedImagePath, type ImageThumbnail } from "./image-reference";

export function imageStorage(root: string) {
    const temporary = join(root, "images", "temporary");
    const saved = join(root, "images", "saved");

    function missing(error: unknown) {
        return (error as NodeJS.ErrnoException).code === "ENOENT";
    }

    async function entries(folder: string) {
        const names = await readdir(folder, { withFileTypes: true }).catch(error => {
            if (missing(error)) return [];
            throw error;
        });
        return (await Promise.all(names
            .filter(entry => entry.isFile() && entry.name.endsWith(".png") && clipboardImageId.test(basename(entry.name, ".png")))
            .map(async entry => {
                const path = join(folder, entry.name);
                const info = await lstat(path).catch(error => {
                    if (missing(error)) return null;
                    throw error;
                });
                return info?.isFile() ? { path, id: basename(entry.name, ".png"), size: info.size } : null;
            }))).flatMap(entry => entry ? [entry] : []);
    }

    async function resolve(type: string, value: string) {
        if (type === "clip" && clipboardImageId.test(value)) {
            const permanent = join(saved, value + ".png");
            const present = await lstat(permanent).catch(error => {
                if (missing(error)) return null;
                throw error;
            });
            return present?.isFile() ? permanent : join(temporary, value + ".png");
        }
        if (type === "file") {
            try {
                const path = normalize(decodeURIComponent(value));
                if (/^[a-z]:\\/i.test(path) && !path.slice(2).includes(":") && supportedImagePath.test(path)) return path;
            } catch {
                return null;
            }
        }
        return null;
    }

    return {
        async captureClipboard(source: Uint8Array) {
            if (!(source instanceof Uint8Array) || source.byteLength > 64 * 1024 ** 2) return null;
            const image = nativeImage.createFromBuffer(Buffer.from(source));
            if (image.isEmpty()) return null;
            const bytes = image.toPNG();
            await mkdir(temporary, { recursive: true });
            const id = randomUUID();
            await writeFile(join(temporary, id + ".png"), bytes, { flag: "wx" });
            return id;
        },

        async retain(text: string) {
            const ids = new Set(referencedClipboardImages(text));
            if (!ids.size) return;
            await mkdir(saved, { recursive: true });
            for (const id of ids) {
                const pending = join(temporary, id + ".png");
                const target = join(saved, id + ".png");
                const info = await lstat(pending).catch(error => {
                    if (missing(error)) return null;
                    throw error;
                });
                if (!info?.isFile()) continue;
                await copyFile(pending, target, constants.COPYFILE_EXCL).catch(error => {
                    if (error.code !== "EEXIST") throw error;
                });
                await unlink(pending).catch(error => {
                    if (!missing(error)) throw error;
                });
            }
        },

        async status(protectedIds: ReadonlySet<string>, clean = false) {
            const [pending, retained] = await Promise.all([entries(temporary), entries(saved)]);
            const cleanable = pending.filter(entry => !protectedIds.has(entry.id));
            if (clean) {
                for (const entry of cleanable) {
                    await unlink(entry.path).catch(error => {
                        if (!missing(error)) throw error;
                    });
                }
            }
            const sum = (items: typeof pending) => items.reduce((size, entry) => size + entry.size, 0);
            return {
                temporaryBytes: sum(clean ? pending.filter(entry => protectedIds.has(entry.id)) : pending),
                savedBytes: sum(retained),
                cleanableBytes: clean ? 0 : sum(cleanable),
            };
        },

        async thumbnail(type: string, value: string, previous?: string): Promise<ImageThumbnail | null> {
            const path = await resolve(type, value);
            const info = path && await stat(path).catch(() => null);
            const version = info && info.isFile() ? info.size + ":" + info.mtimeMs + ":" + info.ctimeMs : "missing";
            if (version === previous) return null;
            if (!path || version === "missing") return { version };
            const image = nativeImage.createFromPath(path);
            if (image.isEmpty()) return { version };
            const { width, height } = image.getSize();
            const scale = Math.min(1, 384 / Math.max(width, height));
            const preview = scale < 1 ? image.resize(width >= height ? { width: 384 } : { height: 384 }) : image;
            return { version, ratio: width / height, source: preview.toDataURL() };
        },

        async action(type: string, value: string, action: "open" | "paint" | "copy") {
            const path = await resolve(type, value);
            if (!path || !(await stat(path).catch(() => null))?.isFile()) return false;
            const image = nativeImage.createFromPath(path);
            if (image.isEmpty()) return false;
            if (action === "copy") {
                const data = new Blob([Uint8Array.from(image.toPNG())], { type: "image/png" });
                await clipboard.write([new ClipboardItem({ "image/png": data })]);
            } else if (action === "open") {
                const error = await shell.openPath(path);
                if (error) throw Error(error);
            } else {
                await new Promise<void>((done, failed) => {
                    const child = spawn("mspaint.exe", [path], { stdio: "ignore", windowsHide: true });
                    child.once("error", failed);
                    child.once("spawn", () => {
                        child.unref();
                        done();
                    });
                });
            }
            return true;
        },
    };
}
