import { editorInfoField, MarkdownView, Platform } from "obsidian";
import { StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import type InkswellPlugin from "../../main";
import { featureEnabled } from "../features";
import { t } from "../i18n";
import { splitFrontmatter } from "../lib/frontmatter";
import { selectPassage } from "../scenes/native-editor";
import { analyzeScene, color, EditingOptions, Mark, paint, SceneReport, syntax } from "./scene-analysis";

const repaint = StateEffect.define<null>();
type Snapshot = { path: string; body: string; start: number; report: SceneReport };

/** One scene per plugin. The sidebar and CM views subscribe independently so
 * closing a sidebar never requires retaining its DOM for persistent marks. */
export class SceneEditing {
  view: MarkdownView | null = null;
  snapshot?: Snapshot;
  private editors = new Set<EditorView>();
  private listeners = new Set<() => void>();
  private visible = new Set<HTMLElement>();
  private timer?: number;
  private previewTimer?: number;
  private preview?: Snapshot;
  private generation = 0;
  private started = false;
  constructor(private plugin: InkswellPlugin) {}

  get options(): EditingOptions { return this.plugin.settings.editing ?? {}; }

  editor(path: string) {
    return path === this.plugin.currentScene.get() && this.view?.file?.path === path &&
      this.view.getMode() === "source" ? this.view.editor : null;
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  visibility(el: HTMLElement, visible: boolean) {
    if (this.visible.has(el) === visible) return;
    if (visible) this.visible.add(el);
    else this.visible.delete(el);
    this.refresh();
  }

  async configure(change: (o: EditingOptions) => void) {
    const next = { ...this.options, selected: { ...this.options.selected } };
    change(next);
    this.plugin.settings.editing = next;
    this.refresh();
    await this.plugin.saveSettings();
  }

  select(path: string, from: number, to: number, verify?: string) {
    const editor = this.editor(path);
    if (!editor) return;
    selectPassage(editor, { from, to, verify });
    editor.focus();
  }

  private static extension(service: SceneEditing) {
    return ViewPlugin.fromClass(class {
      decorations: DecorationSet = Decoration.none;
      constructor(view: EditorView) {
        this.view = view;
        service.editors.add(view);
        this.decorations = service.draw(view);
      }
      update(update: ViewUpdate) {
        if (update.docChanged) {
          this.decorations = this.decorations.map(update.changes);
        } else if (update.viewportChanged || (Platform.isMobile && update.selectionSet) ||
          update.transactions.some(tr => tr.effects.some(e => e.is(repaint)))) {
          this.decorations = service.draw(update.view);
        }
      }
      destroy() { service.editors.delete(this.view); }
      private readonly view: EditorView;
    }, { decorations: v => v.decorations });
  }

  start() {
    this.started = true;
    this.plugin.registerEditorExtension(SceneEditing.extension(this));
    this.plugin.register(this.plugin.currentScene.subscribe(() => this.refresh()));
    this.plugin.registerEvent(this.plugin.app.workspace.on("editor-change", (editor, info) => {
      if (info.file?.path === this.plugin.currentScene.get() && editor === this.view?.editor) this.refresh(280);
    }));
    this.plugin.registerEvent(this.plugin.app.workspace.on("active-leaf-change", () => this.refresh()));
    this.plugin.register(() => {
      this.started = false;
      this.generation++;
      window.clearTimeout(this.timer);
      window.clearTimeout(this.previewTimer);
      this.listeners.clear();
      this.editors.clear();
    });
    this.refresh();
  }

  private publish(snapshot?: Snapshot) {
    const previous = (this.preview ?? this.snapshot)?.path;
    this.preview = undefined;
    this.snapshot = snapshot;
    for (const view of this.editors) {
      const path = view.state.field(editorInfoField, false)?.file?.path;
      if (path === snapshot?.path || path === previous) view.dispatch({ effects: repaint.of(null) });
    }
    for (const fn of this.listeners) fn();
  }

  /** During continuous desktop typing, prioritize just the visible lines.
   * The full, debounced job owns counts and cross-line repetition matches. */
  private previewVisible() {
    this.previewTimer = undefined;
    const path = this.plugin.currentScene.get();
    const editor = path && this.editor(path);
    if (!path || !editor || !featureEnabled(this.plugin.settings.disabledFeatures, "editing") ||
      (!this.visible.size && !this.plugin.settings.persistHighlights)) return;
    for (const view of this.editors) {
      if (view.state.field(editorInfoField, false)?.editor !== editor) continue;
      const { body, frontmatter } = splitFrontmatter(editor.getValue());
      const start = frontmatter.length;
      const lo = Math.max(0, view.state.doc.lineAt(view.viewport.from).from - start);
      const hi = view.state.doc.lineAt(view.viewport.to).to - start;
      if (hi <= lo || hi - lo > 16000) return;
      const task = analyzeScene(body, this.options, false, { lo, hi });
      let result = task.next();
      while (!result.done) result = task.next();
      this.preview = { path, start, body, report: result.value };
      view.dispatch({ effects: repaint.of(null) });
      break;
    }
  }

  refresh(delay = 0) {
    if (!this.started) return;
    if (delay && !Platform.isMobile && this.previewTimer === undefined &&
      (this.options.syntax || this.options.prose)) {
      this.previewTimer = window.setTimeout(() => this.previewVisible(), 100);
    } else if (!delay) {
      window.clearTimeout(this.previewTimer);
      this.previewTimer = undefined;
    }
    const generation = ++this.generation;
    window.clearTimeout(this.timer);
    const run = () => {
      const path = this.plugin.currentScene.get();
      const editor = path && this.editor(path);
      const options = this.options;
      const report = this.visible.size > 0;
      const highlight = this.plugin.settings.persistHighlights && (options.syntax || options.prose);
      if (!path || !editor || (!report && !highlight) || !featureEnabled(this.plugin.settings.disabledFeatures, "editing")) {
        if (this.snapshot || this.preview) this.publish();
        return;
      }
      const { body, frontmatter } = splitFrontmatter(editor.getValue());
      const work = analyzeScene(body, options, report);
      const step = () => {
        if (this.generation !== generation) return;
        const until = performance.now() + 7;
        do {
          const result = work.next();
          if (result.done) {
            if (this.editor(path) === editor) this.publish({ path, body, start: frontmatter.length, report: result.value });
            return;
          }
        } while (performance.now() < until);
        this.timer = window.setTimeout(step, 0);
      };
      step();
    };
    this.timer = window.setTimeout(run, delay);
  }

  private draw(view: EditorView): DecorationSet {
    const snap = this.preview ?? this.snapshot;
    if (!snap || (!snap.report.marks.length && !(this.options.syntax && this.options.dim))) return Decoration.none;
    const info = view.state.field(editorInfoField, false);
    if (info?.file?.path !== snap.path || info.editor !== this.editor(snap.path)) return Decoration.none;
    const doc = view.state.doc;
    if (doc.length !== snap.start + snap.body.length) return Decoration.none;
    const o = this.options;
    const active = Platform.isMobile ? doc.lineAt(view.state.selection.main.head) : null;
    const ranges = [];
    for (const { from, to } of view.visibleRanges) {
      const events = new Map<number, Mark[]>();
      const add = (n: number, mark: Mark) => {
        const list = events.get(n) ?? [];
        list.push(mark);
        events.set(n, list);
      };
      for (const mark of snap.report.marks) {
        const lo = mark.from + snap.start, hi = mark.to + snap.start;
        if (lo >= to) break;
        if (hi <= from || (active && lo <= active.to && hi > active.from)) continue;
        add(Math.max(lo, from), mark);
        add(Math.min(hi, to), mark);
      }
      const current = new Set<Mark>();
      let start = from;
      for (const end of [...events.keys(), to].sort((a, b) => a - b)) {
        if (end === start && end === to) continue;
        if (end > start && (current.size || (o.syntax && o.dim))) {
          const layers = [...current].sort((a, b) => (b.to - b.from) - (a.to - a.from));
          const styles = new Map<string, string>();
          if (o.syntax && o.dim && !layers.some(m => syntax.some(k => k === m.key))) styles.set("opacity", "0.45");
          for (const m of layers) {
            const ink = color(m.key === "rhythm" ? m.band ?? "normal" : m.key, o);
            switch (paint(m.key, o)) {
              case "text": styles.set("color", ink); break;
              case "background": styles.set("background-color", ink + "38"); break;
              case "underline": styles.set("text-decoration", "underline " + ink + " 2px"); break;
            }
          }
          const attrs = {
            title: layers.map(m => t(`editing.${m.key}`)).join(" · "),
            style: [...styles].map(([k, v]) => k + ":" + v).join(";")
          };
          if (end > snap.start) ranges.push(Decoration.mark({ class: "inkswell-scene-mark", attributes: attrs }).range(Math.max(start, snap.start), end));
        }
        for (const m of events.get(end) ?? []) {
          if (current.has(m)) current.delete(m);
          else current.add(m);
        }
        start = end;
      }
    }
    return Decoration.set(ranges, true);
  }
}
