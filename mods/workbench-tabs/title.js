// Parse the session title OMP (oh-my-pi) writes into its terminal title.
//
// OMP prefixes the title with a status mark and may add a generated category
// code. This module is pure so it can be tested without loading Herdr.

const OMP_MARK = "π";
const STATUS_MARK = /^[>!:\-|\\/\u2800-\u28FF\u{1F311}-\u{1F31A}]\s*/u;
const PRIVATE_USE_GLYPH = /^[\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]\s*/u;
const CATEGORY_CODE = /^[A-Z0-9]{2,6}:\s+/;

/**
 * Return the human part of an OMP title, or null when the title is not OMP's.
 * Only titles beginning with OMP's marker are considered.
 * @param {string | null | undefined} raw
 * @returns {string | null}
 */
export function parseOmpTitle(raw) {
  let text = String(raw ?? "").trim();
  if (!text.startsWith(OMP_MARK)) return null;

  text = text.slice(OMP_MARK.length).trimStart();
  text = text.replace(STATUS_MARK, "");
  text = text.replace(PRIVATE_USE_GLYPH, "");
  text = text.replace(CATEGORY_CODE, "");
  text = text.trim();
  return text || null;
}
