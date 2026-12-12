import raw from "@/data/catalog.json";

export type CatalogModule = {
  id: number;
  name: string;
  count: number;
};

export type CatalogTool = {
  id: string;
  moduleId: number;
  moduleName: string;
  name: string;
};

export const modules: CatalogModule[] = raw.modules.map((module: any[], id: number) => ({
  id,
  name: String(module[0]),
  count: Number(module[1]),
}));

export const toolsByModule: Record<string, string[]> = raw.toolsByModule;

/**
 * Catalogue IDs are always deterministic: <module-id>-<zero-based-tool-index>.
 * Do not create per-feature exceptions here; workspace routing uses moduleId/name.
 */
export const allTools: CatalogTool[] = modules.flatMap((module) =>
  (toolsByModule[String(module.id)] || []).map((name, index) => ({
    id: `${module.id}-${index}`,
    moduleId: module.id,
    moduleName: module.name,
    name,
  })),
);
