import { syntaxTree } from "@codemirror/language";
import { type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type ViewUpdate,
} from "@codemirror/view";

const punctuation = new Set([
  "EmphasisMark",
  "StrikethroughMark",
  "CodeMark",
  "LinkMark",
  "QuoteMark",
  "Escape",
  "HeaderMark",
]);

type MarkdownTree = ReturnType<typeof syntaxTree>;
type MarkdownNode = MarkdownTree["topNode"];
const numbering = new WeakMap<MarkdownTree, Map<number, Map<number, string>>>();

export function listMarker(
  tree: MarkdownTree,
  marker: MarkdownNode,
  source: string,
  read: (from: number, to: number) => string,
) {
  const list = marker.parent?.parent;
  if (list?.name !== "OrderedList") return "•";
  let lists = numbering.get(tree);
  if (!lists) numbering.set(tree, (lists = new Map()));
  let labels = lists.get(list.from);
  if (!labels) {
    labels = new Map();
    const parentItem = list.parent;
    const parentMark =
      parentItem?.name === "ListItem" &&
      parentItem.parent?.name === "OrderedList"
        ? parentItem.getChild("ListMark")
        : null;
    const prefix = parentMark
      ? listMarker(tree, parentMark, read(parentMark.from, parentMark.to), read)
      : "";
    let number = parentMark ? 1 : undefined;
    for (let item = list.firstChild; item; item = item.nextSibling) {
      if (item.name !== "ListItem") continue;
      const mark = item.getChild("ListMark");
      if (!mark) continue;
      number ??= Number.parseInt(read(mark.from, mark.to), 10);
      labels.set(mark.from, prefix + number++ + ".");
    }
    lists.set(list.from, labels);
  }
  return labels.get(marker.from) ?? source;
}

class ListMarker extends WidgetType {
  constructor(readonly label: string) {
    super();
  }
  eq(other: ListMarker) {
    return this.label === other.label;
  }
  toDOM() {
    const label = document.createElement("span");
    label.className = "md-list-mark";
    label.textContent = this.label;
    return label;
  }
}

class TaskCheckbox extends WidgetType {
  constructor(
    readonly from: number,
    readonly checked: boolean,
  ) {
    super();
  }
  eq(other: TaskCheckbox) {
    return this.from === other.from && this.checked === other.checked;
  }
  toDOM(view: EditorView) {
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "md-task-checkbox";
    checkbox.checked = this.checked;
    checkbox.setAttribute("aria-label", "할 일 완료");
    checkbox.addEventListener("change", () => {
      if (!/^\[[ xX]\]$/.test(view.state.sliceDoc(this.from, this.from + 3)))
        return;
      view.dispatch({
        changes: {
          from: this.from + 1,
          to: this.from + 2,
          insert: checkbox.checked ? "x" : " ",
        },
        userEvent: "input",
      });
      view.focus();
    });
    const lineBox = document.createElement("span");
    lineBox.className = "md-task-box";
    lineBox.append(checkbox);
    return lineBox;
  }
}

function decorate(view: EditorView) {
  const { state } = view;
  const tree = syntaxTree(state);
  const decorations: Range<Decoration>[] = [];
  const lines = new Map<number, Set<string>>();
  const seen = new Set<string>();
  const raw = (from: number, to: number) => {
    const start = state.doc.lineAt(from).from;
    const end = state.doc.lineAt(Math.max(from, to - 1)).to;
    return state.selection.ranges.some(
      (range) => range.from <= end && range.to >= start,
    );
  };
  const selectsMarker = (from: number, to: number) =>
    state.selection.ranges.some((range) => range.from < to && range.to >= from);
  function hide(from: number, to: number) {
    if (from >= to || raw(from, to)) return;
    const key = from + "/" + to;
    if (seen.has(key)) return;
    seen.add(key);
    decorations.push(Decoration.replace({}).range(from, to));
  }
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter(node) {
        const name = node.name;
        const heading = name.match(/Heading([1-6])$/);
        const code = name === "FencedCode";
        const rule = name === "HorizontalRule";
        const quote = name === "Blockquote";
        if (heading || code || rule || quote) {
          const last = state.doc.lineAt(Math.min(node.to, to)).number;
          for (
            let n = state.doc.lineAt(Math.max(node.from, from)).number;
            n <= last;
            n++
          ) {
            const line = state.doc.line(n);
            const classes = lines.get(line.from) ?? new Set<string>();
            if (heading) classes.add("md-h" + heading[1]);
            if (code) classes.add("md-code");
            if (quote) classes.add("md-quote");
            if (rule && !raw(line.from, line.to)) classes.add("md-rule");
            lines.set(line.from, classes);
          }
        }
        if (name === "ListMark") {
          const task = node.node.parent
            ?.getChild("Task")
            ?.getChild("TaskMarker");
          if (task) return false;
          if (selectsMarker(node.from, node.to)) {
            decorations.push(
              Decoration.mark({ class: "md-list-mark" }).range(
                node.from,
                node.to,
              ),
            );
          } else {
            const label = listMarker(
              tree,
              node.node,
              state.sliceDoc(node.from, node.to),
              (start, end) => state.sliceDoc(start, end),
            );
            decorations.push(
              Decoration.replace({
                widget: new ListMarker(label),
              }).range(node.from, node.to),
            );
          }
          return false;
        }
        if (name === "TaskMarker") {
          const mark = node.node.parent?.parent?.getChild("ListMark");
          const from = mark?.from ?? node.from;
          if (!selectsMarker(from, node.to)) {
            const checked =
              state.sliceDoc(node.from + 1, node.to - 1).toLowerCase() === "x";
            decorations.push(
              Decoration.replace({
                widget: new TaskCheckbox(node.from, checked),
              }).range(from, node.to),
            );
          }
          return false;
        }
        if (rule) {
          hide(node.from, node.to);
          return false;
        }
        if (name === "Link" || name === "Image") {
          const marks = node.node.getChildren("LinkMark");
          const close = marks[1];
          if (close && marks.length > 2 && !raw(node.from, node.to)) {
            hide(marks[0].from, marks[0].to);
            hide(close.from, node.to);
            return false;
          }
        }
        if (punctuation.has(name)) {
          const line = state.doc.lineAt(node.to);
          let end = node.to;
          if (name === "HeaderMark" || name === "QuoteMark") {
            end +=
              state.sliceDoc(end, line.to).match(/^[ \t]*/)?.[0].length ?? 0;
          }
          if (state.doc.lineAt(node.from).number === line.number)
            hide(node.from, end);
          return false;
        }
        if (name === "CodeInfo") hide(node.from, node.to);
        return undefined;
      },
    });
  }
  for (const [from, classes] of lines) {
    decorations.push(
      Decoration.line({ class: [...classes].join(" ") }).range(from),
    );
  }
  return Decoration.set(decorations, true);
}

export const inlineMarkdown = ViewPlugin.fromClass(
  class {
    decorations;
    constructor(view: EditorView) {
      this.decorations = decorate(view);
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = decorate(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
