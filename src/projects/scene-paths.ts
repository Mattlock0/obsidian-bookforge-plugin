import { normalizePath, type TFile } from "obsidian";

/** Resolve the scene folder relative to the index note's folder. */
export function sceneFolderPath(indexFile: TFile, sceneFolder: string): string {
  const base = indexFile.parent?.path ?? "";
  const relative = sceneFolder.replace(/^\/+|\/+$/g, "");
  if (!relative) return base || "/";
  return normalizePath(base ? `${base}/${relative}` : relative);
}

export function sceneNotePath(folder: string, title: string): string {
  return normalizePath(folder === "/" ? `${title}.md` : `${folder}/${title}.md`);
}
