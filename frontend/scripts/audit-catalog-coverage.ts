import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const catalog = JSON.parse(readFileSync(resolve(root, "data/catalog.json"), "utf8")) as {
  modules: Array<[string, number, string, string]>;
  toolsByModule: Record<string, string[]>;
};
const sourceFiles: string[] = [];
function collectFiles(directory: string) {
  const absolute = resolve(root, directory);
  if (!existsSync(absolute)) return;
  for (const entry of readdirSync(absolute)) {
    const file = resolve(absolute, entry);
    if (statSync(file).isDirectory()) collectFiles(file.replace(root + "/", ""));
    else if (/\\.(ts|tsx)$/.test(entry) && !entry.endsWith(".d.ts")) sourceFiles.push(file);
  }
}
collectFiles("app");
collectFiles("lib");
collectFiles("tests");
const sourceText = new Map(sourceFiles.map((file) => [file, readFileSync(file, "utf8")]));
const dispatcher = readFileSync(resolve(root, "lib/engines/menu-costing.ts"), "utf8");
const ui = readFileSync(resolve(root, "app/ui.tsx"), "utf8");
const dispatched = new Set(
  [...dispatcher.matchAll(/case\s+"([^"]+)"/g)].map((match) => match[1]),
);

// Dedicated module workspaces may call their own authenticated API or perform
// domain calculations locally instead of using the central calculation switch.
const moduleWorkspaces: Record<number, string[]> = {
  0: ["app/menu-engineering-workspace.tsx", "app/menu-pricing-workspace.tsx", "app/tool-workspace.tsx"],
  1: ["app/inventory-workspace.tsx"],
  2: ["app/vendor-workspace.tsx", "app/procurement-workspace.tsx"],
  3: ["app/finance-catalog-workspace.tsx", "app/daily-reconciliation-workspace.tsx"],
  4: ["app/gst-workspace.tsx"],
  5: ["app/staff-workspace.tsx", "app/staff-catalog-workspace.tsx"],
  6: ["app/food-safety-workspace.tsx", "app/food-safety-catalog-workspace.tsx"],
  7: ["app/platform-workspace.tsx", "app/platform-advanced-workspace.tsx", "app/tool-workspace.tsx"],
  8: ["app/customer-workspace.tsx"],
  9: ["app/marketing-workspace.tsx"],
  10: ["app/kitchen-ops-workspace.tsx"],
  11: ["app/table-dinein-workspace.tsx"],
  12: ["app/delivery-workspace.tsx"],
  13: ["app/business-setup-workspace.tsx"],
  14: ["app/franchise-workspace.tsx"],
  15: ["app/waste-sustainability-workspace.tsx"],
  16: ["app/beverage-workspace.tsx"],
  17: ["app/catering-workspace.tsx"],
  18: ["app/technology-pos-workspace.tsx"],
  19: ["app/legal-catalog-workspace.tsx"],
  20: ["app/owner-catalog-workspace.tsx"],
  21: ["app/growth-strategy-workspace.tsx"],
  22: ["app/emergency-crisis-workspace.tsx"],
  23: ["app/virtual-brand-workspace.tsx"],
  24: ["app/tiffin-workspace.tsx"],
  25: ["app/smallware-workspace.tsx"],
  26: ["app/recipe-r-and-d-workspace.tsx"],
  27: ["app/legal-insurance-workspace.tsx"],
  28: ["app/growth-strategy-workspace.tsx"],
};
const moduleCoverage = catalog.modules.map(([moduleName], moduleId) => {
  const files = moduleWorkspaces[moduleId] ?? [];
  const missingFiles = files.filter((file) => !existsSync(resolve(root, file)));
  const routePresent = moduleId === 27
    ? ui.includes("Music/PPL & Novex License Tracker") && ui.includes("Signage & Outdoor Ad License Tracker") && ui.includes("Miscellaneous Local Body Compliance Checklist")
    : ui.includes("tool.moduleId===" + moduleId);
  return { moduleId, moduleName, routePresent, workspaceFiles: files.length, missingFiles };
});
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
const toolEvidence = entries.map((entry) => {
  const matches = [...sourceText.entries()].filter(([, content]) => content.includes(entry.toolName));
  const codeMatches = matches.filter(([file]) => !file.includes("/tests/"));
  const testMatches = matches.filter(([file]) => file.includes("/tests/"));
  return { ...entry, codeFiles: codeMatches.map(([file]) => file.replace(root + "/", "")), testFiles: testMatches.map(([file]) => file.replace(root + "/", "")) };
});
const noCodeEvidence = toolEvidence.filter((entry) => entry.codeFiles.length === 0);
const noTestEvidence = toolEvidence.filter((entry) => entry.testFiles.length === 0);

const mappedModules = moduleCoverage.filter((module) => module.routePresent && module.workspaceFiles > 0 && module.missingFiles.length === 0);
const workflowMapped = entries.filter((entry) => {
  const module = moduleCoverage[entry.moduleId];
  return module.routePresent && module.workspaceFiles > 0 && module.missingFiles.length === 0;
});
const summary = {
  modules: catalog.modules.length,
  catalogueTools: entries.length,
  exactCentralDispatcherMatches: covered.length,
  toolsUsingDedicatedModuleWorkspacesOrAPIs: uncovered.length,
  modulesWithWorkspaceAndUIRoute: mappedModules.length,
  toolsMappedToModuleWorkspace: workflowMapped.length,\n  toolsWithToolSpecificSourceReference: entries.length - noCodeEvidence.length,\n  toolsWithNamedTestReference: entries.length - noTestEvidence.length,
  warning: "This is a static route/file audit only. It does not prove each tool's domain logic, tenant authorization, persistence correctness, tests, CI or staging acceptance.",
};
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
if (mappedModules.length !== catalog.modules.length || workflowMapped.length !== entries.length || noCodeEvidence.length > 0) {
  process.stderr.write("One or more catalogue modules lack a mapped workspace or UI route.\n");
  process.exitCode = 1;
}
if (noCodeEvidence.length) {\n  process.stdout.write("\\nTools without a tool-specific source reference:\\n");\n  for (const item of noCodeEvidence) process.stdout.write("- [" + item.moduleId + "] " + item.moduleName + ": " + item.toolName + "\\n");\n}\nif (noTestEvidence.length) {\n  process.stdout.write("\\nTools without a named test reference (acceptance tests still required):\\n");\n  for (const item of noTestEvidence) process.stdout.write("- [" + item.moduleId + "] " + item.moduleName + ": " + item.toolName + "\\n");\n}\nif (uncovered.length) {
  process.stdout.write("\nTools without an exact central dispatcher case (may use module APIs/workspaces):\n");
  for (const item of uncovered) {
    process.stdout.write("- [" + item.moduleId + "] " + item.moduleName + ": " + item.toolName + "\n");
  }
}
