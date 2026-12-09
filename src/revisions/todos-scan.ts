/** Scan scene bodies for revision markers using LF-normalized offsets. */

import { App, TFile } from "obsidian";
import { DEFAULT_MARKERS, GapHit, MarkerSet, findGaps } from "../lib/placeholders";
import { stripFrontmatter } from "../lib/frontmatter";
import { toLf } from "../lib/line-endings";

export interface SceneTodos {
  title: string;
  path: string;
  todos: GapHit[];
}

/** Scan the given scenes for inline markers, returning only scenes that have any. */
export async function scanProjectTodos(
  app: App,
  scenes: { title: string; path: string | null }[],
  markers: MarkerSet = DEFAULT_MARKERS
): Promise<SceneTodos[]> {
  const groups: SceneTodos[] = [];
  for (const scene of scenes) {
    if (!scene.path) continue;
    const file = app.vault.getAbstractFileByPath(scene.path);
    if (!(file instanceof TFile)) continue;
    // Normalize line endings for native editor offsets.
    const body = toLf(stripFrontmatter(await app.vault.cachedRead(file)));
    const todos = findGaps(body, markers);
    if (todos.length) groups.push({ title: scene.title, path: scene.path, todos });
  }
  return groups;
}
