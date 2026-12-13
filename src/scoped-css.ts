function restrictRules(
  container: CSSStyleSheet | CSSConditionRule | CSSStyleRule,
) {
  for (let index = container.cssRules.length - 1; index >= 0; index--) {
    const rule = container.cssRules[index];
    if (rule instanceof CSSStyleRule) {
      rule.selectorText = rule.selectorText.replace(
        /:root\b|#editor(?![\w-])/g,
        ":scope#editor",
      );
      restrictRules(rule);
    } else if (rule instanceof CSSConditionRule) {
      restrictRules(rule);
    } else if (!(rule instanceof CSSNestedDeclarations)) {
      container.deleteRule(index);
    }
  }
}

export function editorCss(source: string) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(source);
  restrictRules(sheet);
  const rules = Array.from(sheet.cssRules, (rule) => rule.cssText).join("\n");
  return "@scope (#editor) {\n" + rules + "\n}";
}
