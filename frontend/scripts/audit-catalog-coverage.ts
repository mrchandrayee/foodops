import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const catalog = JSON.parse(readFileSync(resolve(root, "data/catalog.json"), "utf8")) as {
  modules: Array<[string, number, string, string]>;
  toolsByModule: Record<string, string[]>;
};
const dispatcher = readFileSync(resolve(root, "lib/engines/menu-costing.ts"), "utf8");
const dispatched = new Set(
  [...dispatcher.matchAll(/case\s+"([^"]+)"/g)].map((match) => match[1]),
);
const entries = catalog.modules.flatMap((_, moduleId) =>
  (catalog.toolsByModule[String(moduleId)] ?? []).map((toolName) => ({
    moduleId,
    moduleName: catalog.modules[moduleId][0],
    toolName,
    hasExactDispatcherCase: dispatched.has(toolName),
  })),
);
const covered = entries.filter((entry) => entry.hasExactDispatcherCase);
const uncovered = entries.filter((entry) => !entry.hasExactDispatcherCase);
const summary = {
  modules: catalog.modules.length,
  catalogueTools: entries.length,
  exactDispatcherMatches: covered.length,
  noExactDispatcherMatch: uncovered.length,
  warning: "Dispatcher presence is not proof of a complete UI, API, persistence, tenant authorization or tested workflow.",
};
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
if (uncovered.length) {
  process.stdout.write("\nTools without an exact central dispatcher case:\n");
  for (const item of uncovered) {
    process.stdout.write("- [" + item.moduleId + "] " + item.moduleName + ": " + item.toolName + "\n");
  }
}
