import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { syntaxTree } from "@codemirror/language";
import type { Range } from "@codemirror/state";
import { Decoration, EditorView, keymap, ViewPlugin, WidgetType, type ViewUpdate } from "@codemirror/view";

class ColorChip extends WidgetType {
    constructor(readonly from: number, readonly color: string) {
        super();
    }

    eq(other: ColorChip) {
        return this.from === other.from && this.color === other.color;
    }

    toDOM(view: EditorView) {
        const input = document.createElement("input");
        input.type = "color";
        input.className = "css-color-chip";
        input.title = this.color;
        input.setAttribute("aria-label", this.color + " 색상 변경");
        if (/^#[\da-f]{4}(?:[\da-f]{4})?$/i.test(this.color) || /^(?:rgba|hsla)\(|\//i.test(this.color)) {
            input.setAttribute("alpha", "");
        }
        input.value = this.color;
        input.addEventListener("change", () => {
            const to = this.from + this.color.length;
            if (view.state.sliceDoc(this.from, to) !== this.color) return;
            view.dispatch({
                changes: { from: this.from, to, insert: input.value },
                userEvent: "input",
            });
        });
        return input;
    }
}

function colors(view: EditorView) {
    const tree = syntaxTree(view.state);
    const decorations: Range<Decoration>[] = [];
    for (const { from, to } of view.visibleRanges) {
        tree.iterate({ from, to, enter(node) {
            if (node.name !== "ColorLiteral" && node.name !== "CallExpression") return;
            if (node.to < from || node.to > to) return;
            const value = view.state.sliceDoc(node.from, node.to);
            if (node.name === "CallExpression" && !/^(?:rgba?|hsla?|hwb|color)\(/i.test(value)) return;
            if (!CSS.supports("color", value) || /\b(?:var|env)\(|\bcurrentcolor\b/i.test(value)) return;
            decorations.push(Decoration.widget({
                widget: new ColorChip(node.from, value),
                side: 1,
            }).range(node.to));
            return false;
        } });
    }
    return Decoration.set(decorations, true);
}

const colorChips = ViewPlugin.fromClass(class {
    decorations;

    constructor(view: EditorView) { this.decorations = colors(view); }

    update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged ||
            syntaxTree(update.startState) !== syntaxTree(update.state)) {
            this.decorations = colors(update.view);
        }
    }
}, { decorations: plugin => plugin.decorations });

export function createCssEditor(parent: HTMLElement, doc: string) {
    return new EditorView({
        parent,
        doc,
        extensions: [
            css(), history(), EditorView.lineWrapping, colorChips,
            EditorView.contentAttributes.of({
                "aria-label": "사용자 CSS",
                spellcheck: "false",
                autocapitalize: "off",
                autocomplete: "off",
            }),
            keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        ],
    });
}
