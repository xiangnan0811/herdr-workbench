import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "../tools/lib/workbench.mjs";

const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
const json = (rel) => JSON.parse(read(rel));

test("Gallery keys use a root keys.json with only the workbench layout section", () => {
  assert.equal(fs.existsSync(path.join(REPO_ROOT, "keys.json")), true);
  assert.equal(fs.existsSync(path.join(REPO_ROOT, "keys.snippet.json")), false);
  const keys = json("keys.json");
  assert.deepEqual(Object.keys(keys), ["layout:workbench"]);
  for (const [key, command] of Object.entries(keys["layout:workbench"])) {
    assert.match(key, /^ctrl-alt-/);
    assert.match(command, /^workbench-tabs\./);
  }
});

test("layout uses the generic workbench-tabs mod and the Gallery preview", () => {
  const layout = read("layouts/workbench.json");
  assert.match(layout, /"mod": "workbench-tabs"/);
  assert.match(layout, /"preview": "mods\/workbench-tabs\/preview.svg"/);
  assert.doesNotMatch(layout, /sheet-tabs-omp/);
});

test("RECIPE follows the official six-part Gallery order", () => {
  const recipe = read("RECIPE.md");
  assert.match(recipe, /^# Herdr Workbench/m);
  assert.match(recipe, /!\[Herdr Workbench\]\(preview\.png\)/);
  const headings = [...recipe.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(headings, [
    "What you see",
    "How it behaves",
    "Built from",
    "Watch out",
    "Done when",
  ]);
});

test("manifest, package, layout and notices agree on v0.4.1", () => {
  const manifest = json("maintenance/mods-manifest.json");
  const pkg = json("package.json");
  assert.equal(pkg.version, "0.4.1");
  assert.equal(manifest.workbench.version, pkg.version);
  assert.equal(manifest.layout.keys, "keys.json");
  assert.equal(manifest.mods["workbench-tabs"].license, "Apache-2.0");
  assert.equal(manifest.mods["repository-health"].standalone.ready, true);
  for (const name of Object.keys(manifest.mods)) {
    assert.equal(fs.existsSync(path.join(REPO_ROOT, "mods", name, "SOURCE.md")), true, name);
  }
});

test("optional font is not bundled or forced in the example settings", () => {
  const settings = json("config/settings.example.json");
  assert.equal(JSON.stringify(settings).includes("font"), false);
  const fonts = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if ([".git", "node_modules", ".tmp"].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ttf|otf|woff2?)$/i.test(entry.name)) fonts.push(path.relative(REPO_ROOT, full));
    }
  };
  walk(REPO_ROOT);
  assert.deepEqual(fonts, []);
});

test("language selection is local, defaults to English, and falls back safely", async () => {
  const { normalizeLanguage, setLanguage, tr } = await import("../mods/repository-health/i18n.js");
  assert.equal(normalizeLanguage(undefined), "en");
  assert.equal(normalizeLanguage("zh"), "zh-CN");
  assert.equal(normalizeLanguage("zh-CN"), "zh-CN");
  assert.equal(normalizeLanguage("fr"), "en");
  setLanguage(undefined);
  assert.equal(tr("Refresh", "刷新"), "Refresh");
  setLanguage("zh-CN");
  assert.equal(tr("Refresh", "刷新"), "刷新");
  setLanguage("en");
});

test("RECIPE lists all mods and better-alerts settings match its schema", () => {
  const manifest = json("maintenance/mods-manifest.json");
  const recipe = read("RECIPE.md");
  for (const name of Object.keys(manifest.mods)) {
    assert.match(recipe, new RegExp(`\`${name}\``), `${name} missing from RECIPE.md`);
  }
  const alertsMod = json("mods/better-alerts/mod.json");
  const alertsSchema = json("mods/better-alerts/mod.schema.json");
  const defined = Object.keys(alertsSchema.properties.settings.properties.alerts.properties);
  for (const key of Object.keys(alertsMod.settings.alerts)) {
    assert.equal(defined.includes(key), true, `better-alerts setting ${key} missing from mod.schema.json`);
  }
});

test("image-preview language selection defaults to English and falls back safely", async () => {
  const { normalizeLanguage, stringsFor } = await import("../mods/image-preview/i18n.js");
  assert.equal(normalizeLanguage(undefined), "en");
  assert.equal(normalizeLanguage("zh"), "zh-CN");
  assert.equal(normalizeLanguage("zh-CN"), "zh-CN");
  assert.equal(normalizeLanguage("ja"), "en");
  assert.equal(stringsFor(undefined).fit, "Fit");
  assert.equal(stringsFor("zh").fit, "适应");
});
