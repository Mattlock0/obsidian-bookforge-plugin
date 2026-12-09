import { TFile } from "obsidian";
import type InkswellPlugin from "../../main";
import { t } from "../i18n";
import { tryFileOp } from "../lib/notify";
import { createScene, type CreateSceneOptions } from "../outliner/create-scene";
import { chapterRuns } from "../outliner/outline";
import { newStructureId } from "../outliner/structure";
import { sceneNotePath } from "../projects/scene-paths";
import type { ProjectStore } from "../projects/project-store";
import { isMultiScene } from "../projects/types";
import { readSceneMeta } from "./scene-meta";

export async function createFromEditor(
  { app, store, settings }: Pick<InkswellPlugin, "app"> & {
    store: ProjectStore;
    settings: Parameters<typeof createScene>[2];
  },
  source: TFile,
  unit: "scene" | "chapter"
): Promise<void> {
  const context = store.findSceneByPath(source.path);
  if (!context || !isMultiScene(context.project.draft)) return;
  const { project, scene } = context;
  const indexFile = app.vault.getAbstractFileByPath(project.vaultPath);
  if (!(indexFile instanceof TFile)) return;
  const folder = store.resolveSceneFolder(indexFile, context.project.draft.sceneFolder);
  const taken = new Set(project.scenes.map((entry) => entry.title.toLowerCase()));
  let number = 1;
  let title = `Scene ${number}`;
  while (taken.has(title.toLowerCase()) || app.vault.getAbstractFileByPath(sceneNotePath(folder, title))) {
    title = `Scene ${++number}`;
  }

  const scenes = project.scenes.map((entry) => {
    const file = entry.path && app.vault.getAbstractFileByPath(entry.path);
    const { chapter, act } = file instanceof TFile ? readSceneMeta(app, file) : {};
    return { ...entry, chapter, act };
  });
  const index = project.scenes.indexOf(scene);
  const { runs } = chapterRuns(scenes, project.inkswell?.chapters);
  const run = runs.find((item) => item.indices.includes(index));
  const actId = run?.cfg?.actId;
  const act = project.inkswell?.acts?.find((group) => group?.id === actId)?.title ??
    run?.indices.map((i) => scenes[i].act).find((label) => label?.trim()) ?? scenes[index].act;
  const opts: CreateSceneOptions = { title, folder, afterTitle: scene.title, meta: { act, chapter: run?.title } };

  if (unit === "chapter") {
    const after = run ? run.indices[run.indices.length - 1] : index;
    const chapter = `Chapter ${1 + runs.filter((item) => item.indices[0] <= after).length}`;
    const group = { id: newStructureId(), title: chapter, firstScene: title, ...(actId ? { actId } : {}) };
    const following = runs.find((item) => item.indices[0] === after + 1 && item.title === chapter);
    opts.afterTitle = scenes[after].title;
    opts.indent = scenes[run?.indices[0] ?? index].indent;
    opts.meta = { act, chapter };
    opts.updateChapters = (current, before, updated) => {
      if (before === updated) return null;
      const chapters = [...(current ?? [])];
      // An equally titled chapter immediately after the new one needs its own anchor.
      if (following) {
        const firstScene = scenes[following.indices[0]].title;
        const existing = chapters.findIndex((item) => item && item.id === following.cfg?.id);
        if (existing >= 0) chapters[existing] = { ...chapters[existing], firstScene };
        else chapters.push({ id: newStructureId(), title: chapter, firstScene });
      }
      chapters.push(group);
      return chapters;
    };
  }

  const file = await createScene(app, store, settings, project, opts);
  if (!file) return;
  store.trackCreatedScene(file, project.vaultPath);
  await tryFileOp(async () => {
    await app.workspace.getLeaf("tab").openFile(file, { active: true, eState: { rename: "all" } });
  }, t("app.sceneNavigation.missing"));
}
