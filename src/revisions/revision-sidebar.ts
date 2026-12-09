import { App, TFile } from "obsidian";
import { t } from "../i18n";
import { tryFileOp } from "../lib/notify";
import { DEFAULT_MARKERS, MarkerSet } from "../lib/placeholders";
import { Project } from "../projects/types";
import type { SceneHighlight } from "../scenes/native-editor";
import { decisionsOf, filterDecisions } from "./decisions";
import { persistRevisions } from "./revisions";
import { RevisionModal } from "./revision-modal";
import { DecisionRowContext, renderRevisionGroupItems } from "./revision-rows";
import { scanProjectTodos } from "./todos-scan";
import { RevisionDecision } from "./types";
import { RevisionGroup, buildRevisionGroups } from "./revision-work";

/** Opens the scene note at the optional passage. */
export type RevisionJump = (path: string, highlight?: SceneHighlight) => void;

export class RevisionSidebar {
  private host: HTMLElement | null = null;
  private file: TFile | null = null;
  private showApplied = false;
  /** Bumped per render so a slow marker scan can't fill a stale pane. */
  private token = 0;

  constructor(
    private app: App,
    private onJump: RevisionJump,
    /** The effective to-do markers, read at render time (gotcha 17). */
    private getMarkers: () => MarkerSet = () => DEFAULT_MARKERS
  ) {}

  render(host: HTMLElement, file: TFile | null, project: Project): void {
    this.host = host;
    this.file = file;
    host.empty();
    host.addClass("inkswell-revsidebar");

    // Toolbar: log a decision for the current scene + reveal applied ones.
    const bar = host.createDiv({ cls: "inkswell-revsidebar__bar" });
    const add = bar.createEl("button", { cls: "inkswell-revsidebar__add", text: t("revise.logDecision") });
    add.onclick = () => new RevisionModal(this.app, project, this.currentSceneTitle(project), "").open();
    const toggle = bar.createEl("label", { cls: "inkswell-revsidebar__toggle" });
    const cb = toggle.createEl("input", { type: "checkbox" });
    cb.checked = this.showApplied;
    cb.onchange = () => {
      this.showApplied = cb.checked;
      if (this.host) this.render(this.host, this.file, project);
    };
    toggle.createSpan({ text: t("revise.showApplied") });

    const listEl = host.createDiv({ cls: "inkswell-revsidebar__list" });
    listEl.createDiv({ cls: "inkswell-stats__muted", text: t("revise.scanning") });

    const token = ++this.token;
    void this.build(project).then((groups) => {
      if (token !== this.token) return; // stale: re-rendered or panel swapped away
      listEl.empty();
      if (groups.length === 0) {
        listEl.createDiv({ cls: "inkswell-stats__muted", text: t("revise.sidebar.empty") });
        return;
      }
      for (const g of groups) this.renderGroup(listEl, project, g);
    });
  }

  // --- Data ------------------------------------------------------------------

  private async build(project: Project): Promise<RevisionGroup[]> {
    const todos = await scanProjectTodos(this.app, project.scenes, this.getMarkers());
    const all = decisionsOf(project);
    const decisions = this.showApplied ? all : filterDecisions(all, { status: "pending" });
    return buildRevisionGroups(project.scenes, todos, decisions, this.file?.path ?? null);
  }

  private currentSceneTitle(project: Project): string | null {
    const path = this.file?.path;
    return (path && project.scenes.find((s) => s.path === path)?.title) || null;
  }

  // --- Rendering -------------------------------------------------------------

  private renderGroup(parent: HTMLElement, project: Project, g: RevisionGroup): void {
    const count = g.todos.length + g.decisions.length;
    // Current scene + the whole-project group stay expanded; other scenes collapse
    // (they can be a long list project-wide) — a native <details> remembers toggles.
    const expanded = g.isCurrent || g.path === null;
    const box = parent.createEl("details", { cls: "inkswell-revsidebar__group" });
    box.open = expanded;
    const summary = box.createEl("summary", { cls: "inkswell-revsidebar__scene" });
    summary.createSpan({ text: g.isCurrent ? t("revise.sidebar.thisScene", { title: g.title }) : g.title });
    if (count > 0) summary.createSpan({ cls: "inkswell-revsidebar__count", text: String(count) });

    if (count === 0) {
      box.createDiv({ cls: "inkswell-stats__muted", text: t("revise.sidebar.sceneEmpty") });
      return;
    }
    renderRevisionGroupItems(box, project, g, this.rowContext(), (path, from, to, verify) =>
      this.onJump(path, { from, to, verify })
    );
  }

  private rowContext(): DecisionRowContext {
    return {
      app: this.app,
      persist: (project, transform) => this.persist(project, transform),
      markers: this.getMarkers(),
    };
  }

  private persist(
    project: Project,
    transform: (current: RevisionDecision[]) => RevisionDecision[]
  ): void {
    void tryFileOp(
      () => persistRevisions(this.app, project, transform),
      t("revision.saveFailed")
    );
  }
}
