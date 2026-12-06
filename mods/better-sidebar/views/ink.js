// Black or white text, whichever reads better on a fill: the same luminance test
// workbench-tabs uses for program tabs, with theme and user hex colors alike.

/** #rgb, #rrggbb or #rrggbbaa (alpha ignored) to {r,g,b}, else null. */
function rgbOf(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(String(hex ?? ""));
  if (!m) return null;
  const digits = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
}

/** WCAG relative luminance (0 black .. 1 white), or null for a non-hex color. */
export function relativeLuminance(hex) {
  const rgb = rgbOf(hex);
  if (!rgb) return null;
  const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const [r, g, b] = rgb.map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The better of black and white on `hex`; black when they tie. */
export function inkOn(hex) {
  const light = relativeLuminance(hex);
  if (light === null) return "#ffffff";
  return (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? "#000000" : "#ffffff";
}
