// Ctrl-click (Cmd-click) on a picture path in a terminal opens the same overlay
// the terminal's own pictures use. Herdr only calls this for a path it recognized
// and that matched mod.json's image rule; a missing or remote path has no
// `link.path`, so it falls through to Herdr's usual diagnostic.
import * as herdr from "herdr";

export async function handleLink(click) {
  const link = click?.link;
  if (link?.kind !== "file" || !link.path) return "pass";
  // On a stock Herdr without the native image API, leave the link to Herdr's
  // native handling instead of hiding it behind an unsupported-version dialog.
  if (typeof herdr.imageFile !== "function") return "pass";
  // One file preview at a time: the native dialog key replaces the previous
  // one rather than stacking another decoded bitmap on top.
  herdr.openOverlay({
    mod: "image-preview",
    kind: "dialog",
    key: "image-preview-file",
    frame: "none",
    width: 0.94,
    height: 0.9,
    props: { mode: "file", path: link.path, on: click.source?.machine ?? null, from: "link" },
  });
  return "handled";
}
