#!/usr/bin/env node
// Recompute the per-mod file counts and hashes after an intentional edit.
// This does not update upstream pins or patches; do those separately.
import fs from "node:fs";
import path from "node:path";
import { MANIFEST_PATH, REPO_ROOT, hashTree, loadManifest, writeJson } from "../tools/lib/workbench.mjs";

const manifest = loadManifest();
for (const [name, spec] of Object.entries(manifest.mods)) {
  const dir = path.join(REPO_ROOT, "mods", name);
  if (!fs.existsSync(dir)) throw new Error(`missing mod directory: ${dir}`);
  const next = hashTree(dir);
  spec.integrity = { files: next.files, sha256: next.sha256 };
  console.log(`${name}: ${next.files} files ${next.sha256}`);
}
writeJson(MANIFEST_PATH, manifest);
console.log(`updated ${MANIFEST_PATH}`);
