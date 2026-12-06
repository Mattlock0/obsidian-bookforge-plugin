import { App, Editor, FuzzySuggestModal, MarkdownView, Notice, TFile } from "obsidian";
import type InkswellPlugin from "../../main";
import { t } from "../i18n";
import { splitFrontmatter } from "../lib/frontmatter";
import { MarkKind, toggleInlineMark } from "../lib/inline-format";
import { nearestIndexOf } from "../lib/text-locate";
import { MarkerDef, insertableMarkers, markerSet, markerTemplate } from "../lib/placeholders";
import { EditorPlaces } from "../views/editor-place";
import { chapterDestination } from "./navigation";
import { readSceneMeta } from "./scene-meta";

export interface SceneHighlight {
  from: number;
  to: number;
  verify?: string;
}

export type ScenePlaces = EditorPlaces<ReturnType<Editor["getScrollInfo"]>>;

export function selectPassage(editor: Editor, highlight: SceneHighlight): void {
  if (!Number.isInteger(highlight.from) || !Number.isInteger(highlight.to)) return;
  const text = editor.getValue();
  const frontmatter = splitFrontmatter(text).frontmatter.length;
  let from = frontmatter + highlight.from;
  let to = frontmatter + highlight.to;
  if (typeof highlight.verify === "string" && highlight.verify && text.slice(from, to) !== highlight.verify) {
    const nearby = nearestIndexOf(text.slice(frontmatter), highlight.verify, highlight.from);
    from = nearby < 0 ? frontmatter : frontmatter + nearby;
    to = nearby < 0 ? frontmatter : from + highlight.verify.length;
  }
  if (from < frontmatter || to > text.length || to < from) return;
  const start = editor.offsetToPos(from);
  const end = editor.offsetToPos(to);
  editor.setSelection(start, end);
  editor.scrollIntoView({ from: start, to: end }, true);
}

export async function openSceneNote(app: App, path: string, highlight?: SceneHighlight): Promise<void> {
  const file = app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    new Notice(t("app.sceneNavigation.missing"));
    return;
  }
  await app.workspace.openLinkText(file.path, "", "tab", { active: true });
  const view = app.workspace.getActiveViewOfType(MarkdownView);
  if (highlight && view?.file?.path === path) {
    if (view.getMode() === "preview") {
      await view.leaf.setViewState({ type: "markdown", active: true, state: { file: path, mode: "source" } });
    }
    const target = app.workspace.getActiveViewOfType(MarkdownView);
    if (target?.file?.path === path) selectPassage(target.editor, highlight);
  }
}

export async function navigateScene(
  plugin: InkswellPlugin,
  view: MarkdownView,
  unit: "scene" | "chapter",
  direction: -1 | 1,
  places: ScenePlaces
): Promise<void> {
  const file = view.file;
  const context = file && plugin.store.findSceneByPath(file.path);
  if (!file || !context) return;
  const { project, scene } = context;
  const index = project.scenes.indexOf(scene);
  let next = index + direction;
  if (unit === "chapter") {
    const destination = chapterDestination(project.scenes.map(({ title, path }) => {
      const note = path ? plugin.app.vault.getAbstractFileByPath(path) : null;
      return { title, chapter: note instanceof TFile ? readSceneMeta(plugin.app, note).chapter : undefined };
    }), project.inkswell?.chapters, index, direction);
    if ("error" in destination) {
      new Notice(t(destination.error === "boundary" ? "app.sceneNavigation.boundary" : "app.sceneNavigation.chapter"));
      return;
    }
    next = destination.index;
  }
  const entry = project.scenes[next];
  if (!entry) {
    new Notice(t("app.sceneNavigation.boundary"));
    return;
  }
  const target = entry.path ? plugin.app.vault.getAbstractFileByPath(entry.path) : null;
  if (!(target instanceof TFile)) {
    new Notice(t("app.sceneNavigation.missing"));
    return;
  }
  const source = view.editor;
  places.remember(file.path, {
    anchor: source.posToOffset(source.getCursor("anchor")),
    head: source.posToOffset(source.getCursor("head")),
    docLength: source.getValue().length,
    scroll: source.getScrollInfo(),
    focus: true,
  });
  const leaf = plugin.settings.sceneNavigationNewTab ? plugin.app.workspace.getLeaf("tab") : view.leaf;
  await leaf.setViewState({ type: "markdown", active: true, state: { file: target.path, mode: "source" } });
  if (!(leaf.view instanceof MarkdownView) || leaf.view.file?.path !== target.path) return;
  const editor = leaf.view.editor;
  const place = unit === "scene" ? places.recall(target.path, editor.getValue().length) : null;
  if (place) {
    const anchor = editor.offsetToPos(place.anchor);
    const head = editor.offsetToPos(place.head);
    editor.setSelection(anchor, head);
    if (place.scroll) editor.scrollTo(place.scroll.left, place.scroll.top);
    else editor.scrollIntoView({ from: head, to: head }, true);
  } else {
    selectPassage(editor, { from: 0, to: 0 });
  }
  editor.focus();
}

export function toggleMark(editor: Editor, kind: MarkKind): void {
  const result = toggleInlineMark(
    editor.getValue(), editor.posToOffset(editor.getCursor("from")), editor.posToOffset(editor.getCursor("to")), kind
  );
  editor.replaceRange(result.insert, editor.offsetToPos(result.from), editor.offsetToPos(result.to));
  editor.setSelection(editor.offsetToPos(result.anchor), editor.offsetToPos(result.head));
}

export class MarkerPicker extends FuzzySuggestModal<MarkerDef> {
  private markers: MarkerDef[];
  private path: string | undefined;

  constructor(plugin: InkswellPlugin, private view: MarkdownView) {
    super(plugin.app);
    this.path = view.file?.path;
    this.markers = insertableMarkers(markerSet(plugin.settings.listOverrides.markers));
    this.setPlaceholder(t("write.marker.pickerPlaceholder"));
  }

  getItems(): MarkerDef[] {
    return this.markers;
  }

  getItemText(marker: MarkerDef): string {
    return marker.label;
  }

  onChooseItem(marker: MarkerDef): void {
    if (this.view.file?.path !== this.path) return;
    const editor = this.view.editor;
    const start = editor.posToOffset(editor.getCursor("from"));
    const { text, cursor } = markerTemplate(marker);
    editor.replaceSelection(text);
    editor.setCursor(editor.offsetToPos(start + cursor));
  }
}
