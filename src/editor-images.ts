import { EditorSelection, Prec, type Range } from "@codemirror/state";
import { Decoration, EditorView, keymap, ViewPlugin, WidgetType } from "@codemirror/view";
import { clipboardImageToken, fileImageToken, imageTokenPattern, supportedImagePath, type ImageAction } from "./image-reference";

const api = window.textify;

class Picture extends WidgetType {
    constructor(readonly token: string, readonly type: string, readonly value: string) {
        super();
    }

    eq(other: Picture) {
        return this.token === other.token;
    }

    toDOM() {
        const box = document.createElement("span");
        box.className = "textify-picture is-missing";
        box.dataset.imageToken = this.token;
        box.contentEditable = "false";
        box.draggable = true;
        box.setAttribute("role", "img");
        box.setAttribute("aria-label", "이미지를 불러오는 중");
        const image = document.createElement("img");
        image.alt = "";
        image.draggable = false;
        const placeholder = document.createElement("span");
        placeholder.className = "textify-picture-missing";
        placeholder.setAttribute("aria-hidden", "true");
        box.append(image, placeholder);
        let version: string | undefined;
        let busy = false;
        const refresh = async () => {
            if (busy) return;
            busy = true;
            try {
                const thumbnail = await api.imageThumbnail(this.type, this.value, version);
                if (!thumbnail) return;
                version = thumbnail.version;
                box.classList.toggle("is-missing", !thumbnail.source);
                if (thumbnail.source) image.src = thumbnail.source;
                else image.removeAttribute("src");
                const ratio = thumbnail.ratio ?? Number(box.dataset.ratio ?? 1);
                box.dataset.ratio = String(ratio);
                box.style.setProperty("--picture-ratio", String(Math.max(0.625, Math.min(1.6, ratio))));
                box.setAttribute("aria-label", thumbnail.source ? "첨부 이미지" : "이미지 없음");
            } catch {
                box.setAttribute("aria-label", "이미지 없음");
            } finally {
                busy = false;
            }
        };
        void refresh();
        box.dataset.refreshTimer = String(window.setInterval(refresh, 1800));
        return box;
    }

    destroy(dom: HTMLElement) {
        window.clearInterval(Number(dom.dataset.refreshTimer));
    }

    ignoreEvent() {
        return false;
    }
}

function pictures(view: EditorView) {
    const ranges: Range<Decoration>[] = [];
    for (const { from, to } of view.visibleRanges) {
        const start = view.state.doc.lineAt(from).from;
        const end = view.state.doc.lineAt(to).to;
        for (const match of view.state.sliceDoc(start, end).matchAll(imageTokenPattern())) {
            const position = start + match.index;
            if (position + match[0].length <= from || position >= to) continue;
            ranges.push(Decoration.replace({
                widget: new Picture(match[0], match[1], match[2]),
            }).range(position, position + match[0].length));
        }
    }
    return Decoration.set(ranges, true);
}

const widgets = ViewPlugin.fromClass(class {
    decorations;
    constructor(view: EditorView) {
        this.decorations = pictures(view);
    }
    update(update: import("@codemirror/view").ViewUpdate) {
        if (update.docChanged || update.viewportChanged) this.decorations = pictures(update.view);
        if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged) {
            queueMicrotask(() => markSelection(update.view));
        }
    }
}, {
    decorations: plugin => plugin.decorations,
    provide: plugin => EditorView.atomicRanges.of(view => view.plugin(plugin)?.decorations ?? Decoration.none),
});

type PictureRange = { from: number; to: number; token: string };

function findAround(view: EditorView, position: number, predicate: (range: PictureRange) => boolean) {
    const line = view.state.doc.lineAt(position);
    for (const match of line.text.matchAll(imageTokenPattern())) {
        const from = line.from + match.index;
        const range = { from, to: from + match[0].length, token: match[0] };
        if (predicate(range)) return range;
    }
}

function focusedPicture(view: EditorView) {
    const selection = view.state.selection.main;
    if (selection.empty) return undefined;
    return findAround(view, selection.from, item => item.from === selection.from && item.to === selection.to);
}

function markSelection(view: EditorView) {
    const item = view.hasFocus ? focusedPicture(view) : undefined;
    for (const node of view.contentDOM.querySelectorAll<HTMLElement>(".textify-picture")) {
        const position = view.posAtDOM(node);
        const selected = !!item && item.token === node.dataset.imageToken && position >= item.from && position <= item.to;
        node.classList.toggle("is-selected", selected);
    }
}

function remove(view: EditorView, range: PictureRange) {
    view.dispatch({ changes: { from: range.from, to: range.to }, userEvent: "delete" });
    view.focus();
}

function deletePicture(view: EditorView, backward: boolean) {
    const selection = view.state.selection.main;
    const item = focusedPicture(view) ?? (selection.empty && findAround(view, selection.head,
        range => backward ? range.to === selection.head : range.from === selection.head));
    if (!item) return false;
    remove(view, item);
    return true;
}

export const editorImages = [
    widgets,
    Prec.highest(keymap.of([
        { key: "Backspace", run: view => deletePicture(view, true) },
        { key: "Delete", run: view => deletePicture(view, false) },
    ])),
];

export function bindPictureInteractions(view: EditorView) {
    const editor = view.contentDOM;
    let dragging: { document: typeof view.state.doc; range: PictureRange } | undefined;

    const hit = (event: Event) => {
        const node = event.target instanceof Element && event.target.closest<HTMLElement>(".textify-picture");
        const token = node && node.dataset.imageToken;
        if (!node || !token) return;
        const position = view.posAtDOM(node);
        return findAround(view, position, item => item.token === token && item.from <= position && item.to >= position);
    };

    const select = (range: PictureRange) => {
        view.focus();
        view.dispatch({ selection: EditorSelection.single(range.from, range.to) });
        markSelection(view);
    };

    async function perform(action: ImageAction, item: PictureRange) {
        const document = view.state.doc;
        if (action === "delete") {
            remove(view, item);
            return;
        }
        const match = [...item.token.matchAll(imageTokenPattern())][0];
        try {
            const done = await api.imageAction(match[1], match[2], action === "cut" ? "copy" : action);
            if (action === "cut" && done && view.state.doc === document) remove(view, item);
        } catch (error) {
            alert(String(error));
        }
    }

    editor.addEventListener("mousedown", event => {
        const item = hit(event);
        if (item && event.button === 0) {
            select(item);
            event.stopPropagation();
        }
    }, true);
    editor.addEventListener("click", event => {
        const item = hit(event);
        if (!item) return;
        event.preventDefault();
        select(item);
    }, true);
    editor.addEventListener("contextmenu", event => {
        const item = hit(event);
        if (!item) return;
        event.preventDefault();
        event.stopPropagation();
        select(item);
        const document = view.state.doc;
        void api.imageMenu().then(action => {
            if (action && view.state.doc === document) return perform(action, item);
        }).catch(error => alert(String(error)));
    }, true);

    editor.addEventListener("keydown", event => {
        if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
        const action = event.code === "KeyC" ? "copy" : event.code === "KeyX" ? "cut" : null;
        const item = action && focusedPicture(view);
        if (!action || !item) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) void perform(action, item);
    }, true);

    for (const action of ["copy", "cut"] as const) {
        editor.addEventListener(action, event => {
            const item = focusedPicture(view);
            if (!item) return;
            event.preventDefault();
            event.stopPropagation();
            void perform(action, item);
        }, true);
    }

    editor.addEventListener("paste", event => {
        const file = Array.from(event.clipboardData?.files ?? []).find(candidate => candidate.type.startsWith("image/"));
        if (!file) return;
        event.preventDefault();
        event.stopPropagation();
        const document = view.state.doc;
        const { from, to } = view.state.selection.main;
        void file.arrayBuffer().then(bytes => api.captureImage(new Uint8Array(bytes))).then(id => {
            if (id && view.state.doc === document) {
                const token = clipboardImageToken(id);
                view.dispatch({ changes: { from, to, insert: token }, selection: { anchor: from + token.length }, userEvent: "input.paste" });
            }
        }).catch(error => alert(String(error)));
    }, true);

    editor.addEventListener("dragstart", event => {
        const range = hit(event);
        if (!range || !event.dataTransfer) return;
        dragging = { document: view.state.doc, range };
        event.dataTransfer.setData("application/x-textify-image", range.token);
        event.dataTransfer.effectAllowed = "move";
        event.stopPropagation();
    }, true);
    editor.addEventListener("dragend", () => { dragging = undefined; });
    editor.addEventListener("dragover", event => {
        if (!event.dataTransfer || (!dragging && !event.dataTransfer.types.includes("Files"))) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = dragging ? "move" : "copy";
    }, true);
    editor.addEventListener("drop", event => {
        const transfer = event.dataTransfer;
        if (!transfer || (!dragging && !transfer.types.includes("Files"))) return;
        event.preventDefault();
        event.stopPropagation();
        const where = view.posAtCoords({ x: event.clientX, y: event.clientY }, false);
        if (where === null) return;
        const overlapping = findAround(view, where, range => range.from < where && range.to > where);
        const position = overlapping ? (where - overlapping.from < overlapping.to - where ? overlapping.from : overlapping.to) : where;
        if (dragging?.document === view.state.doc && transfer.types.includes("application/x-textify-image")) {
            const range = dragging.range;
            dragging = undefined;
            if (position >= range.from && position <= range.to) return;
            const destination = position > range.to ? position - range.token.length : position;
            view.dispatch({
                changes: [{ from: range.from, to: range.to }, { from: position, insert: range.token }],
                selection: { anchor: destination, head: destination + range.token.length },
                userEvent: "move.drop",
            });
            view.focus();
            return;
        }
        const tokens = [...transfer.files].map(file => api.imageFilePath(file))
            .filter(path => supportedImagePath.test(path)).map(fileImageToken).join("");
        if (!tokens) return;
        view.dispatch({ changes: { from: position, insert: tokens }, selection: { anchor: position + tokens.length }, userEvent: "input.drop" });
        view.focus();
    }, true);
}
