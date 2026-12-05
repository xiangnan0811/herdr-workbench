import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, copyTree, makeTemp, removeTree, rewriteModNames } from "../tools/lib/workbench.mjs";

function rewriteTree(dir, from, to) {
  for (const rel of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!rel.isFile()) continue;
    const file = path.join(rel.parentPath ?? rel.path, rel.name);
    const buffer = fs.readFileSync(file);
    if (buffer.includes(0)) continue;
    const text = buffer.toString("utf8");
    const next = rewriteModNames(text, { [from]: to });
    if (next !== text) fs.writeFileSync(file, next, "utf8");
  }
}

test("the documented native Gallery flow installs beside a conflicting mod without the project installer", () => {
  const root = makeTemp("hwb-native-gallery-");
  const app = path.join(root, "app");
  const bin = path.join(root, "bin");
  try {
    fs.mkdirSync(path.join(app, "layouts"), { recursive: true });
    fs.mkdirSync(path.join(app, "mods", "better-changes"), { recursive: true });
    fs.mkdirSync(bin, { recursive: true });
    fs.writeFileSync(path.join(app, "mods", "better-changes", "mod.json"), '{"title":"Existing","version":"9.9.9"}\n');
    fs.writeFileSync(path.join(app, "layouts", "workbench.json"), '{"id":"existing","children":[]}\n');
    fs.writeFileSync(path.join(app, "keys.json"), '{"global":{"alt-1":"space.select:1"},"layout:workbench":{"ctrl-alt-9":"tab.next"}}\n');
    const herdr = path.join(bin, "herdr-app");
    fs.writeFileSync(herdr, '#!/bin/sh\ncase "$1" in --version) echo "herdr-app 0.1.20";; check) exit 0;; esac\nexit 0\n');
    fs.chmodSync(herdr, 0o755);

    // Native agent rules: copy the layout and mods, but rename collisions and
    // rewrite the layout, asset paths, commands, and keys. No custom installer.
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "maintenance", "mods-manifest.json"), "utf8"));
    const layoutName = "workbench-native";
    const renamed = "better-changes-workbench";
    const layoutText = fs.readFileSync(path.join(REPO_ROOT, "layouts", "workbench.json"), "utf8")
      .split('"better-changes"').join(`"${renamed}"`);
    fs.writeFileSync(path.join(app, "layouts", `${layoutName}.json`), layoutText);

    for (const name of Object.keys(manifest.mods)) {
      const dest = path.join(app, "mods", name === "better-changes" ? renamed : name);
      copyTree(path.join(REPO_ROOT, "mods", name), dest);
      if (name === "better-changes") rewriteTree(dest, "better-changes", renamed);
    }

    const sourceKeys = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "keys.json"), "utf8"));
    const keys = JSON.parse(fs.readFileSync(path.join(app, "keys.json"), "utf8"));
    keys[`layout:${layoutName}`] = sourceKeys["layout:workbench"];
    fs.writeFileSync(path.join(app, "keys.json"), `${JSON.stringify(keys, null, 2)}\n`);

    assert.equal(fs.readFileSync(path.join(app, "mods", "better-changes", "mod.json"), "utf8"), '{"title":"Existing","version":"9.9.9"}\n');
    assert.equal(fs.readFileSync(path.join(app, "layouts", "workbench.json"), "utf8"), '{"id":"existing","children":[]}\n');
    assert.match(fs.readFileSync(path.join(app, "layouts", `${layoutName}.json`), "utf8"), /better-changes-workbench/);
    assert.match(fs.readFileSync(path.join(app, "mods", renamed, "SOURCE.md"), "utf8"), /better-changes-workbench|better-changes/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(app, "keys.json"), "utf8"))["layout:workbench"]["ctrl-alt-9"], "tab.next");

    for (const name of Object.keys(manifest.mods)) {
      const dir = path.join(app, "mods", name === "better-changes" ? renamed : name);
      const result = spawnSync("herdr-app", ["check", dir], { env: { ...process.env, PATH: bin }, encoding: "utf8" });
      assert.equal(result.status, 0, `${name}: ${result.stdout}${result.stderr}`);
    }
  } finally {
    removeTree(root);
  }
});
