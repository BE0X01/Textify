import { getSearchQuery, searchPanelOpen } from "@codemirror/search";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

export const scrollMarkers = ViewPlugin.fromClass(class {
    private readonly rail = document.createElement("div");
    private readonly matches = document.createElement("div");
    private readonly caret = document.createElement("span");
    private readonly resize: ResizeObserver;
    private lines: number[] = [];
    private frame = 0;
    private redrawMatches = true;

    constructor(private readonly view: EditorView) {
        this.rail.className = "editor-scroll-markers";
        this.rail.setAttribute("aria-hidden", "true");
        this.matches.className = "editor-scroll-matches";
        this.caret.className = "editor-scroll-caret";
        this.rail.append(this.matches, this.caret);
        view.dom.append(this.rail);
        this.resize = new ResizeObserver(() => this.schedule(true));
        this.resize.observe(view.scrollDOM);
        this.readMatches();
        this.schedule(true);
    }

    update(update: ViewUpdate) {
        const queryChanged = !getSearchQuery(update.startState).eq(getSearchQuery(update.state));
        const panelChanged = searchPanelOpen(update.startState) !== searchPanelOpen(update.state);
        const matchesChanged = queryChanged || panelChanged || update.docChanged;
        if (matchesChanged) this.readMatches();
        this.schedule(matchesChanged || update.geometryChanged || update.heightChanged);
    }

    private readMatches() {
        const { state } = this.view;
        this.lines = [];
        const query = getSearchQuery(state);
        if (!searchPanelOpen(state) || !query.valid) return;
        const cursor = query.getCursor(state);
        let lastLine = 0;
        for (let result = cursor.next(); !result.done; result = cursor.next()) {
            const from = state.doc.lineAt(result.value.from).number;
            const to = state.doc.lineAt(Math.max(result.value.from, result.value.to - 1)).number;
            for (let line = Math.max(from, lastLine + 1); line <= to; line++) this.lines.push(line);
            lastLine = Math.max(lastLine, to);
        }
    }

    private schedule(matches: boolean) {
        this.redrawMatches ||= matches;
        if (this.frame) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = 0;
            const { view } = this;
            const editor = view.dom.getBoundingClientRect();
            const scroll = view.scrollDOM.getBoundingClientRect();
            this.rail.style.top = (scroll.top - editor.top) + "px";
            this.rail.style.height = view.scrollDOM.clientHeight + "px";
            const height = Math.max(view.contentHeight, 1);
            const fractionAt = (position: number) => {
                const block = view.lineBlockAt(position);
                return Math.min(1, (block.top + block.height / 2) / height);
            };
            this.caret.style.top = (100 * fractionAt(view.state.selection.main.head)) + "%";
            if (!this.redrawMatches) return;
            this.redrawMatches = false;
            const slots = Math.max(1, Math.min(512, Math.floor(view.scrollDOM.clientHeight / 2)));
            const positions = new Set<number>();
            for (const line of this.lines) positions.add(Math.round(fractionAt(view.state.doc.line(line).from) * slots));
            const marks = Array.from(positions, position => {
                const mark = document.createElement("span");
                mark.style.top = (position * 100 / slots) + "%";
                return mark;
            });
            this.matches.replaceChildren(...marks);
        });
    }

    destroy() {
        cancelAnimationFrame(this.frame);
        this.resize.disconnect();
        this.rail.remove();
    }
});
