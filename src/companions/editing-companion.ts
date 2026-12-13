import { setIcon } from "obsidian";
import { formatNumber as num, t } from "../i18n";
import { preserveFocus, tagField } from "../lib/focus-preserve";
import { splitFrontmatter } from "../lib/frontmatter";
import { formatReadTime } from "../stats/format";
import { Project } from "../projects/types";
import { EditingPanel } from "../revisions/editing-panel";
import { REPORT_STOPWORDS, WsSpan } from "../revisions/english";
import {
  band, color, EditingOptions, enabled, Group, prose, SceneReport, syntax, toggleCategory, toggleGroup,
} from "../revisions/scene-analysis";
import { CompanionView } from "./companion-view";

const row = "inkswell-edit-tools__row";
const tabs = ["overview", "frequency", "sentences"] as const;
type Sort = "word" | "count" | "frequency";

export class EditingCompanion extends CompanionView {
  private path?: string;
  private updates: Array<() => void> = [];

  private remember(key: string, open: boolean) {
    const options = this.plugin.settings.editing ??= {};
    if (open === (options.expanded?.[key] ?? false)) return;
    options.expanded = { ...options.expanded, [key]: open };
    void this.plugin.saveSettings();
  }
  private panel?: EditingPanel;
  private tab: typeof tabs[number] = "overview";
  private sort: Sort = "count";
  private ascending = false;
  private common = false;
  private query = "";
  private limit = 50;
  private distribution = false;

  protected companionId(): "editing" { return "editing"; }
  protected openInInkswell() {
    const project = this.project();
    if (project) this.plugin.activeProject.set(project.vaultPath);
    void this.plugin.openInkswell("revise", undefined, "editing");
  }

  override async onOpen() {
    await super.onOpen();
    const service = this.plugin.sceneEditing;
    const syncVisibility = () => service.visibility(this.contentEl, this.contentEl.isShown());
    this.registerEvent(this.app.workspace.on("layout-change", syncVisibility));
    this.registerEvent(this.app.workspace.on("active-leaf-change", syncVisibility));
    const observer = new ResizeObserver(syncVisibility);
    observer.observe(this.contentEl);
    syncVisibility();
    this.register(() => {
      observer.disconnect();
      service.visibility(this.contentEl, false);
    });
    this.register(service.subscribe(() => {
      // Keep buttons in place while counts arrive between clicks.
      if (!this.path || !service.editor(this.path)) this.requestRender();
      else for (const update of this.updates) update();
    }));
  }

  protected override onSceneChanged() {
    this.panel = undefined;
    this.path = undefined;
    this.limit = 50;
    this.query = "";
    super.onSceneChanged();
  }

  protected renderBody(body: HTMLElement, project: Project) {
    const service = this.plugin.sceneEditing;
    this.updates = [];
    const scene = this.sceneFile(project);
    if (!scene || !service.editor(scene.path)) {
      this.empty(body, t("editing.noScene"));
      return;
    }
    const path = scene.path;
    if (this.path !== path || !this.panel) {
      this.path = path;
      const panel: EditingPanel = new EditingPanel(this.app, this.plugin.store, this.plugin.activeProject,
        (target, h) => { if (h) service.select(target, h.from, h.to, h.verify); else service.editor(target)?.focus(); },
        () => Promise.resolve(), {
          path, editor: () => this.panel === panel ? service.editor(path) : null,
          expanded: key => service.options.expanded?.[key] ?? false,
          remember: (key, open) => this.remember(key, open),
        });
      this.panel = panel;
    }

    body.addClass("inkswell-edit-tools");
    body.createDiv({ cls: "inkswell-edit-tools__scene", text: scene.basename });
    const section = (key: Group | "report", build: (host: HTMLElement) => void) => {
      const details = body.createEl("details", { cls: "inkswell-companion__section" });
      details.open = service.options.expanded?.[key] ?? false;
      details.createEl("summary", { text: t(`editing.${key}`) });
      const host = details.createDiv({ cls: "inkswell-companion__sectionbody" });
      if (details.open) build(host);
      details.ontoggle = () => {
        if (!details.isConnected) return;
        const open = details.open;
        if (open && !host.childElementCount) build(host);
        this.remember(key, open);
      };
    };
    this.panel.render(body.createDiv());
    for (const group of ["syntax", "prose"] as const) section(group, host => this.controls(host, group));
    section("report", host => {
      const update = () => preserveFocus(host, () => {
        host.empty();
        if (service.snapshot?.path === path) this.report(host, service.snapshot.report);
        else this.empty(host, t("editing.loading"));
      });
      this.updates.push(update);
      update();
    });
  }

  private navigate(spans: WsSpan[], backwards = false) {
    const service = this.plugin.sceneEditing;
    const snap = service.snapshot;
    const editor = snap && service.editor(snap.path);
    if (!snap || !editor || !spans.length || splitFrontmatter(editor.getValue()).body !== snap.body) return;
    const at = editor.posToOffset(editor.getCursor("from")) - snap.start;
    const selected = editor.somethingSelected();
    const hit = backwards ? [...spans].reverse().find(s => s.from < at) ?? spans[spans.length - 1]
      : spans.find(s => s.from > at || (!selected && s.from === at)) ?? spans[0];
    service.select(snap.path, hit.from, hit.to, snap.body.slice(hit.from, hit.to));
  }

  private controls(host: HTMLElement, group: Group) {
    const service = this.plugin.sceneEditing;
    const sync: Array<() => void> = [];
    const apply = (change: (o: EditingOptions) => void) => {
      void service.configure(change);
      for (const update of sync) update();
    };
    const choice = (key: typeof syntax[number] | typeof prose[number] | "dim") => {
      const item = host.createDiv({ cls: "inkswell-edit-choice" });
      const label = t(`editing.${key}`);
      const button = item.createEl("button", { cls: "inkswell-edit-choice__button" });
      button.setAttribute("aria-label", label);
      tagField(button, "editing-" + key);
      const dot = button.createSpan({ cls: "inkswell-edit-tools__dot" });
      dot.toggleClass("is-line", group === "prose");
      button.createSpan({ text: label, cls: "inkswell-edit-tools__label" });
      const count = button.createSpan({ cls: "inkswell-edit-choice__count" });
      const check = button.createSpan({ cls: "inkswell-edit-choice__check" });
      setIcon(check, "check");
      const nav = item.createDiv({ cls: "inkswell-edit-choice__nav" });
      let hits: WsSpan[] = [];
      if (key !== "dim") {
        for (const back of [true, false]) {
          const arrow = nav.createEl("button", { cls: "clickable-icon" });
          setIcon(arrow, back ? "chevron-left" : "chevron-right");
          arrow.setAttribute("aria-label", label + " · " + t(back ? "editing.prev" : "editing.next"));
          arrow.onclick = () => this.navigate(hits, back);
        }
      }
      button.onclick = () => apply(o => {
        if (key === "dim") o.dim = !o.dim;
        else toggleCategory(o, group, key);
      });
      const update = () => {
        const o = service.options;
        const active = key === "dim" ? !!o.dim : enabled(o, key);
        button.setAttribute("aria-pressed", String(active));
        item.setCssProps({ "--ink": key === "dim" ? "var(--text-muted)" : color(key === "rhythm" ? "long" : key, o) });
        const report = service.snapshot?.path === this.path ? service.snapshot?.report : undefined;
        hits = active && key !== "dim" ? report?.marks.filter(m => m.key === key) ?? [] : [];
        count.setText(active && key !== "dim" ? num(hits.length) : "");
        nav.hidden = !hits.length;
      };
      sync.push(update);
      update();
    };
    for (const key of group === "syntax" ? syntax : prose) choice(key);
    if (group === "syntax") choice("dim");
    const actions = host.createDiv({ cls: "inkswell-edit-choice__actions" });
    for (const value of [true, false]) {
      const button = actions.createEl("button", { text: t(value ? "editing.enableAll" : "editing.disableAll") });
      button.onclick = () => apply(o => toggleGroup(o, group, value));
    }
    this.updates.push(() => { for (const update of sync) update(); });
  }

  private report(host: HTMLElement, report: SceneReport) {
    const bar = host.createDiv({ cls: "inkswell-subtabs" });
    for (const tab of tabs) {
      const btn = bar.createEl("button", { cls: "inkswell-subtab", text: t(`editing.${tab}`) });
      btn.toggleClass("is-active", tab === this.tab);
      btn.onclick = () => { this.tab = tab; this.requestRender(); };
    }
    if (this.tab === "frequency") return this.frequency(host, report);
    if (this.tab === "sentences") return this.sentences(host, report);
    const n = report.sentences.length;
    const stats = {
      words: report.words, characters: report.characters, spaces: report.spaces,
      vocabulary: report.frequency.size, sentences: n, paragraphs: report.paragraphs,
      average: n ? report.words / n : 0, pages: report.words ? Math.max(1, Math.round(report.words / 250)) : 0,
      minutes: formatReadTime(report.words), grade: report.grade,
    };
    for (const [key, value] of Object.entries(stats)) {
      const item = host.createDiv({ cls: row });
      item.createSpan({ text: t(`editing.${key as keyof typeof stats}`) });
      item.createEl("strong", { text: typeof value === "string" ? value : num(value, { maximumFractionDigits: 1 }) });
    }
  }

  private frequency(host: HTMLElement, report: SceneReport) {
    const input = host.createEl("input", { type: "search" });
    input.placeholder = t("editing.find");
    input.value = this.query;
    tagField(input, "editing-frequency");
    const common = host.createEl("label", { cls: row });
    const box = common.createEl("input", { type: "checkbox" });
    box.checked = this.common;
    common.createSpan({ text: t("editing.common") });
    const list = host.createDiv();
    const render = () => {
      list.empty();
      const head = list.createDiv({ cls: row });
      for (const sort of ["word", "count", "frequency"] as const) {
        const button = head.createEl("button", { text: t(`editing.${sort}`) });
        if (this.sort === sort) button.appendText(this.ascending ? " ↑" : " ↓");
        button.onclick = () => {
          this.ascending = this.sort === sort ? !this.ascending : sort === "word";
          this.sort = sort;
          render();
        };
      }
      const query = this.query.toLowerCase();
      const words = [...report.frequency].filter(([w]) => (this.common || !REPORT_STOPWORDS.has(w)) && w.includes(query));
      words.sort(([a, x], [b, y]) => (this.ascending ? 1 : -1) *
        (this.sort === "word" ? a.localeCompare(b) : x.length - y.length) || a.localeCompare(b));
      if (!words.length) this.empty(list, t("editing.noMatches"));
      for (const [word, spans] of words.slice(0, this.limit)) {
        const item = list.createEl("button", { cls: "inkswell-edit-tools__word" });
        const share = spans.length / report.words;
        item.setCssProps({ "--share": share * 100 + "%" });
        item.createSpan({ text: word });
        item.createSpan({ text: num(spans.length) });
        item.createSpan({ text: num(share, { style: "percent", maximumSignificantDigits: 3 }) });
        item.onclick = () => this.navigate(spans);
      }
      if (words.length > this.limit) list.createEl("button", { text: t("editing.moreWords") }).onclick =
        () => { this.limit += 50; render(); };
    };
    input.oninput = () => { this.query = input.value; this.limit = 50; render(); };
    box.onchange = () => { this.common = box.checked; render(); };
    render();
  }

  private sentences(host: HTMLElement, report: SceneReport) {
    const o = this.plugin.sceneEditing.options;
    const bar = host.createDiv({ cls: "inkswell-subtabs" });
    for (const dist of [false, true]) {
      const button = bar.createEl("button", { cls: "inkswell-subtab", text: t(dist ? "editing.distribution" : "editing.rhythm") });
      button.toggleClass("is-active", dist === this.distribution);
      button.onclick = () => { this.distribution = dist; this.requestRender(); };
    }
    const chart = host.createDiv({ cls: "inkswell-edit-tools__chart" });
    const counts = new Map<number, number>();
    for (const s of report.sentences) counts.set(s.words, (counts.get(s.words) ?? 0) + 1);
    const data = this.distribution ? [...counts].sort(([a], [b]) => a - b)
      : report.sentences.map(s => [s.words, s.words]);
    const max = data.reduce((m, [, n]) => Math.max(m, n), 1);
    data.forEach(([words, n], i) => {
      const label = this.distribution ? t("editing.range", { name: num(words), count: num(n) })
        : t("editing.sentence", { index: num(i + 1), count: num(words) });
      const button = chart.createEl("button", { attr: { "aria-label": label, title: label } });
      button.setCssProps({ "--height": 100 * n / max + "%", "--ink": color(band(words, o), o) });
      button.onclick = () => this.navigate(this.distribution ? report.sentences.filter(s => s.words === words) : [report.sentences[i]]);
    });
    const legend = host.createDiv({ cls: "inkswell-edit-tools__legend" });
    for (const b of ["short", "normal", "long", "veryLong"] as const) {
      legend.createSpan({ text: t(`editing.${b}`) }).setCssProps({ "--ink": color(b, o) });
    }
  }
}
