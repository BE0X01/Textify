import { applyFonts } from "./appearance";
import type { Settings } from "./shared";

const form = document.querySelector("form")!;
const input = (id: string) =>
  document.querySelector<HTMLInputElement>("#" + id)!;
const button = (id: string) =>
  document.querySelector<HTMLButtonElement>("#" + id)!;
const exit = document.querySelector<HTMLSelectElement>("#exit")!;
const theme = document.querySelector<HTMLSelectElement>("#theme")!;
const uiFont = input("ui-font");
const editorFont = input("editor-font");
const folder = input("folder");
const template = input("template");
const save = button("save");
const cssSource = document.querySelector<HTMLTextAreaElement>("#css-source")!;
let initialCss = "";
const error = document.getElementById("error")!;
const categories =
  document.querySelectorAll<HTMLButtonElement>("[data-section]");

const showError = (caught: unknown) => {
  error.textContent = String(caught);
};
const initial = window.preferences.get();
save.disabled = true;
initial
  .then(({ settings, section, css }) => {
    cssSource.value = css;
    initialCss = cssSource.value;
    selectSection(section);
    applyFonts(settings);
    theme.value = settings.theme;
    uiFont.value = settings.uiFont;
    editorFont.value = settings.editorFont;
    exit.value = settings.exitMode;
    input("line-numbers").checked = settings.lineNumbers;
    input("markdown-gutter").checked = settings.markdownGutter;
    input("preview").checked = settings.preview;
    input("spellcheck").checked = settings.spellcheck;
    folder.value = settings.defaultFolder;
    template.value = settings.filenameTemplate;
    save.disabled = false;
  })
  .catch(showError);
function selectSection(section: string) {
  for (const item of categories) {
    const selected = item.dataset.section === section;
    if (selected) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
    document.getElementById(item.dataset.section!)!.hidden = !selected;
  }
}
for (const category of categories) {
  category.onclick = () => selectSection(category.dataset.section!);
}
button("reset-css").onclick = async () => {
  try {
    cssSource.value = await window.preferences.defaultCss();
    cssSource.focus();
  } catch (caught) {
    showError(caught);
  }
};
cssSource.addEventListener("keydown", (event) => {
  if (event.ctrlKey && event.code === "KeyS") {
    event.preventDefault();
    form.requestSubmit(save);
  }
});
button("browse").onclick = async () => {
  try {
    const selected = await window.preferences.folder(folder.value);
    if (selected) folder.value = selected;
  } catch (caught) {
    showError(caught);
  }
};
button("reset").onclick = () => {
  folder.value = "";
};
button("cancel").onclick = () => window.close();
form.onsubmit = async (event) => {
  event.preventDefault();
  save.disabled = true;
  try {
    await window.preferences.save(
      {
        ...(await initial).settings,
        theme: theme.value as Settings["theme"],
        uiFont: uiFont.value.trim(),
        editorFont: editorFont.value.trim(),
        exitMode: exit.value === "restore" ? "restore" : "ask",
        preview: input("preview").checked,
        spellcheck: input("spellcheck").checked,
        lineNumbers: input("line-numbers").checked,
        markdownGutter: input("markdown-gutter").checked,
        defaultFolder: folder.value,
        filenameTemplate: template.value.trim() || "Untitled",
      },
      cssSource.value === initialCss ? undefined : cssSource.value,
    );
  } catch (caught) {
    showError(caught);
    save.disabled = false;
  }
};
