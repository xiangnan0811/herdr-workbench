// Keep OMP tab names in sync with the session title OMP publishes.
//
// This is deliberately OMP-only. Every other tab keeps the name Herdr's native
// tab bar gives it. A name the person typed is preserved until they clear it or
// rename the tab back to the program's default.
import { spaces, panes, run, shared, setShared } from "herdr";
import { parseOmpTitle } from "./title.js";

const ASSIGNED_NAMES = "tab-titles.set";

function isOmp(program) {
  return program?.key === "omp" || String(program?.name ?? "").toLowerCase() === "omp";
}

export function syncOmpNames() {
  const allPanes = panes();
  const assigned = { ...(shared(ASSIGNED_NAMES) ?? {}) };
  const liveTabs = new Set();
  let changed = false;

  for (const space of spaces()) {
    for (const tab of space.tabs ?? []) {
      liveTabs.add(tab.id);
      const inTab = allPanes.filter((pane) => pane.tab === tab.id);
      const agentPane = inTab.find((pane) => pane.program?.agent);
      if (!agentPane || !isOmp(agentPane.program)) continue;

      const programName = agentPane.program.name;
      const manual = tab.named && tab.name !== assigned[tab.id] && tab.name !== programName;
      if (manual) continue;

      const next = parseOmpTitle(agentPane.title);
      if (!next || next === tab.name) continue;

      run("tab.rename", { id: tab.id, name: next });
      assigned[tab.id] = next;
      changed = true;
    }
  }

  for (const id of Object.keys(assigned)) {
    if (liveTabs.has(id)) continue;
    delete assigned[id];
    changed = true;
  }

  if (changed) setShared(ASSIGNED_NAMES, assigned);
}
