import type { Settings } from "./shared";

export function applyFonts(settings: Settings) {
  const style = document.documentElement.style;
  for (const [property, value] of [
    ["--selected-ui-font", settings.uiFont],
    ["--selected-editor-font", settings.editorFont],
  ]) {
    const family = value.trim().replace(/["\\]/g, "\\$&");
    if (family)
      style.setProperty(
        property,
        '"' + family + '", "Malgun Gothic", sans-serif',
      );
    else style.removeProperty(property);
  }
}
