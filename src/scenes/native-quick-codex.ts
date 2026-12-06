import { MarkdownView, Notice, TFile } from "obsidian";
import type InkswellPlugin from "../../main";
import { t } from "../i18n";
import { tryFileOp } from "../lib/notify";
import { allCategories, categoryDisplayLabel } from "../codex/types";
import { createEntityForProject, getCodexEntities } from "../codex/codex-store";
import {
  defaultScopeForProject,
  describeCreateScope,
} from "../codex/codex-scope";
import {
  buildLinkText,
  buildReplacement,
  findExistingEntity,
  relocate,
  seedFromSelection,
  selectionInsideWikilink,
} from "../codex/quick-codex";
import { QuickCodexModal } from "../codex/quick-codex-modal";

export function quickCodexFromEditor(plugin: InkswellPlugin, view: MarkdownView): void {
  const { app, settings: s } = plugin;
  const file = view.file;
  if (!file) return;
  const editor = view.editor;
  const doc = editor.getValue();
  const from = editor.posToOffset(editor.getCursor("from"));
  const to = editor.posToOffset(editor.getCursor("to"));
  if (selectionInsideWikilink(doc, from, to)) {
    new Notice(t("write.codex.alreadyLink"));
    return;
  }
  const seed = seedFromSelection(doc, from, to);
  const categories = allCategories(s.customCategories, s.categoryOverrides);
  const projects = plugin.store.getProjects();
  const active = plugin.store.findSceneByPath(file.path)?.project ?? null;
  new QuickCodexModal(app, {
    seed,
    categories,
    defaultCategoryId: plugin.lastQuickCodexType ?? "character",
    entities: getCodexEntities(app),
    scopeHint: describeCreateScope(defaultScopeForProject(active, projects)),
    onSubmit: async ({ name, categoryId, addAlias }) => {
      const def = categories.find((c) => c.id === categoryId);
      if (!def) return;
      plugin.lastQuickCodexType = def.id;
      const existing = findExistingEntity(getCodexEntities(app), name);
      let target: TFile | null = null;
      if (existing) {
        const f = app.vault.getAbstractFileByPath(existing.path);
        target = f instanceof TFile ? f : null;
      } else {
        target = await tryFileOp(
          () => createEntityForProject(app, s, projects, active, def, name),
          t("write.codex.createFailed", { category: categoryDisplayLabel(def) })
        );
      }
      if (!target) return;
      const entryFile = target;
      if (addAlias && seed) {
        const alias = seed.core.split(/\r?\n/)[0].trim();
        plugin.selfWrites.mark(entryFile.path);
        await tryFileOp(
          () =>
            app.fileManager.processFrontMatter(entryFile, (fm: Record<string, unknown>) => {
              const cur = Array.isArray(fm["aliases"])
                ? fm["aliases"].filter((x): x is string => typeof x === "string")
                : [];
              if (!cur.some((a) => a.toLowerCase() === alias.toLowerCase())) {
                fm["aliases"] = [...cur, alias];
              }
            }),
          t("write.codex.aliasFailed")
        );
      }
      if (view.file?.path !== file.path || view.editor !== editor) {
        new Notice(t("write.codex.editorChanged", { name: entryFile.basename }));
        return;
      }
      const range = seed ? relocate(editor.getValue(), seed) : null;
      const insert = range && seed ? buildReplacement(seed, entryFile.basename) : buildLinkText(entryFile.basename, "");
      const start = range ? editor.offsetToPos(range.from) : editor.getCursor();
      const end = range ? editor.offsetToPos(range.to) : start;
      editor.replaceRange(insert, start, end);
    },
  }).open();
}
