// Minimal two-language text selection for Repository Health. The public default
// is English; set the pane prop `{"language":"zh-CN"}` to use Simplified Chinese.
// This is intentionally not an i18n framework: there are no locale files, plural
// rules, or runtime dependencies.

const SUPPORTED = new Set(["en", "zh-CN"]);
const ALIASES = new Map([["zh", "zh-CN"]]);

let current = "en";

export function normalizeLanguage(value) {
  const language = ALIASES.get(value) ?? value;
  return SUPPORTED.has(language) ? language : "en";
}

export function setLanguage(value) {
  current = normalizeLanguage(value);
  return current;
}

export function getLanguage() {
  return current;
}

/** Pick the English or Simplified Chinese variant for the current pane. */
export function tr(en, zhCN) {
  return current === "zh-CN" ? zhCN : en;
}
