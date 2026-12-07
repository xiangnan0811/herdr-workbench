import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  REPO_ROOT,
  hashTree,
  makeTemp,
  mergeKeys,
  removeTree,
  rewriteKeyCommands,
  rewriteLayout,
  rewriteModNames,
} from "../tools/lib/workbench.mjs";

test("hashTree ignores generated files and is order-independent", () => {
  const dir = makeTemp("hwb-hash-");
  try {
    fs.mkdirSync(path.join(dir, "views"), { recursive: true });
    fs.writeFileSync(path.join(dir, "main.js"), "one\n");
    fs.writeFileSync(path.join(dir, "views", "ui.js"), "two\n");
    const first = hashTree(dir);
    fs.writeFileSync(path.join(dir, "gpui-kit.d.ts"), "generated\n");
    fs.writeFileSync(path.join(dir, "jsconfig.json"), "{}\n");
    fs.mkdirSync(path.join(dir, "bin"), { recursive: true });
    fs.writeFileSync(path.join(dir, "bin", "herdr-pr"), "binary\n");
    const second = hashTree(dir);
    assert.equal(second.files, 2);
    assert.equal(second.sha256, first.sha256);
  } finally {
    removeTree(dir);
  }
});

test("rewriteModNames moves folder paths, commands, and quoted names", () => {
  const input = [
    'import x from "mods/better-changes/main.js";',
    'const name = "better-changes";',
    'run("better-changes.refresh");',
  ].join("\n");
  const out = rewriteModNames(input, { "better-changes": "better-changes-workbench" });
  assert.match(out, /mods\/better-changes-workbench\/main\.js/);
  assert.match(out, /"better-changes-workbench"/);
  assert.match(out, /better-changes-workbench\.refresh/);
});

test("rewriteLayout renames mod ids and leaves native mods alone", () => {
  const layout = {
    children: [
      { content: { mod: "better-changes" } },
      { content: { mod: "sheet-side" } },
      { id: "better-changes" },
    ],
    preview: "mods/better-changes/preview.svg",
    terminal_image_viewer: "better-changes",
    link_handlers: ["better-changes", "sheet-side"],
  };
  const out = rewriteLayout(layout, { "better-changes": "better-changes-workbench" });
  assert.equal(out.children[0].content.mod, "better-changes-workbench");
  assert.equal(out.children[1].content.mod, "sheet-side");
  assert.equal(out.children[2].id, "better-changes-workbench");
  assert.equal(out.preview, "mods/better-changes-workbench/preview.svg");
  assert.equal(out.terminal_image_viewer, "better-changes-workbench");
  assert.deepEqual(out.link_handlers, ["better-changes-workbench", "sheet-side"]);
});

test("rewriteKeyCommands follows a renamed command owner", () => {
  const keys = {
    "layout:workbench": {
      "ctrl-alt-1": "workbench-tabs.show-files",
      "ctrl-alt-2": "better-changes.refresh",
      "ctrl-alt-3": "native.command",
    },
  };
  const out = rewriteKeyCommands(keys, { "better-changes": "better-changes-workbench" });
  assert.equal(out["layout:workbench"]["ctrl-alt-1"], "workbench-tabs.show-files");
  assert.equal(out["layout:workbench"]["ctrl-alt-2"], "better-changes-workbench.refresh");
  assert.equal(out["layout:workbench"]["ctrl-alt-3"], "native.command");
});

test("mergeKeys creates a section from the workbench snippet", () => {
  const snippet = { "layout:workbench": { "ctrl-alt-1": "workbench-tabs.show-files" } };
  const { keys } = mergeKeys({ global: { "alt-1": "space.select:1" } }, "workbench-demo", snippet);
  assert.deepEqual(keys["layout:workbench-demo"], snippet["layout:workbench"]);
  assert.equal(keys.global["alt-1"], "space.select:1");
});

test("the repository has no generated mod files", () => {
  for (const name of fs.readdirSync(path.join(REPO_ROOT, "mods"))) {
    const dir = path.join(REPO_ROOT, "mods", name);
    if (!fs.statSync(dir).isDirectory()) continue;
    assert.equal(fs.existsSync(path.join(dir, "gpui-kit.d.ts")), false, `${name} has gpui-kit.d.ts`);
    assert.equal(fs.existsSync(path.join(dir, "jsconfig.json")), false, `${name} has jsconfig.json`);
  }
});
