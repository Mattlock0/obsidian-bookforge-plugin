import { App, Editor, MarkdownView, Menu, Notice } from "obsidian";
import { t, tp, formatNumber } from "../i18n";
import { splitFrontmatter } from "../lib/frontmatter";
import { toLf } from "../lib/line-endings";
import { tryFileOp } from "../lib/notify";
import { maskMarkdown } from "../lib/wordcount";
import { ActiveProject, resolveActive } from "../projects/active-project";
import { updateStyleEntries } from "../projects/index-writer";
import { ProjectStore } from "../projects/project-store";
import { Project } from "../projects/types";
import { SceneHighlight } from "../scenes/native-editor";
import { SectionState } from "../views/panel-kit";
import { ReplaceConfirmModal } from "../views/search-panel";
import { Finding, maskEditingProse, scanMarks, replaceReviewed, spelling } from "./editing";
import { editSpelling, newStyleId, StyleEntry } from "./stylesheet";

const labels = {
  spelling: { title: "editing.spelling", scan: "editing.scanSpelling", none: "audit.style.none" },
  punctuation: { title: "editing.punctuation", scan: "editing.scanPunctuation", none: "editing.none" },
  quotes: { title: "editing.quotes", scan: "editing.scanQuotes", none: "editing.noQuotes" },
} as const;
type Check = keyof typeof labels;
const quotePage = 100;
interface Group {
  path: string;
  title: string;
  body: string;
  hits: Finding[];
}

const checks: Check[] = ["spelling", "punctuation", "quotes"];
const muted = "inkswell-stats__muted";

export class EditingPanel {
  private sections = new SectionState(checks);
  private results: Partial<Record<Check, Group[]>> = {};
  private container?: HTMLElement;
  private draft = "";
  private rules = "";
  private quoteLimit = quotePage;
  private busy = false;
  private editingId?: string;
  private inputs: string[] = [];

  constructor(
    private app: App,
    private store: ProjectStore,
    private active: ActiveProject,
    private jump: (path: string, highlight?: SceneHighlight) => void,
    private saveOpen: (paths: string[]) => Promise<void>,
    private scope: { open: () => void } | { path: string; editor: () => Editor | null; expanded: (key: string) => boolean; remember: (key: string, open: boolean) => void }
  ) {}

  private current() {
    if ("path" in this.scope) return this.store.findSceneByPath(this.scope.path)?.project;
    return resolveActive(this.store.getProjects().filter(p => p.draft.format === "scenes"), this.active.get());
  }

  private redraw() {
    if (this.container?.isConnected) this.render(this.container);
  }

  render(el: HTMLElement) {
    this.container = el;
    el.empty();
    el.addClass("inkswell-audit", "inkswell-editing");
    const project = this.current();
    if (!project) {
      el.createDiv({ cls: muted, text: t("audit.noProjects") });
      return;
    }
    const entries = project.inkswell?.styleSheet?.entries ?? [];
    const key = JSON.stringify([project.vaultPath, project.scenes.map(s => s.path)]);
    if (key !== this.draft) {
      this.results = {};
    }
    if (key !== this.draft || (this.editingId && !entries.some(e => e.id === this.editingId))) {
      this.editingId = undefined;
      this.inputs = [];
    }
    this.draft = key;
    if (JSON.stringify(entries) !== this.rules) delete this.results.spelling;
    this.rules = JSON.stringify(entries);
    const scope = this.scope;
    const actions = el.createDiv({ cls: "inkswell-editing__actions" });
    const all = actions.createEl("button", { cls: "mod-cta inkswell-editing__scan", text: t("path" in scope ? "editing.scanScene" : "audit.style.scan") });
    all.onclick = () => void this.scan(project, entries, checks);
    if ("open" in scope) {
      actions.createEl("button", { cls: "inkswell-editing__sidebar", text: t("companion.openInSidebar") }).onclick = scope.open;
    }
    for (const check of checks) {
      const groups = this.results[check];
      const n = groups?.reduce((sum, g) => sum + g.hits.length, 0);
      const title = t(labels[check].title);
      if ("path" in scope) this.sections.setOpen(check, scope.expanded(check));
      const details = this.sections.section(el, check, n === undefined ? title : t("audit.style.group", { title, count: formatNumber(n) }), host => {
        if (check === "spelling") this.form(host, project, entries);
        const scan = host.createEl("button", { text: t(labels[check].scan) });
        scan.onclick = () => void this.scan(project, entries, [check]);
        if (!groups) return;
        if (!n) {
          host.createDiv({ cls: muted, text: t(check === "spelling" && !entries.length ? "audit.style.needEntry" : labels[check].none) });
        }
        if (check === "quotes") {
          this.replaceAll(host, groups, t("editing.straight"), t("editing.curly"));
        }
        let remaining = check === "quotes" ? this.quoteLimit : Infinity;
        for (const group of groups) {
          if (!remaining) break;
          const hits = group.hits;
          if (!hits.length) continue;
          const header = host.createDiv({ cls: "inkswell-todos__scene", text: t("audit.style.group", { title: group.title, count: formatNumber(hits.length) }) });
          header.setAttribute("aria-label", t("audit.style.open", { title: group.title }));
          header.onclick = () => this.jump(group.path);
          for (const hit of hits.slice(0, remaining)) this.row(host, group, hit);
          remaining = Math.max(0, remaining - hits.length);
        }
        if (check === "quotes" && n && n > this.quoteLimit) {
          host.createEl("button", { text: t("editing.more") }).onclick = () => {
            this.quoteLimit += quotePage;
            this.redraw();
          };
        }
      }, "path" in scope
        ? { detailsCls: "inkswell-companion__section", bodyCls: "inkswell-companion__sectionbody" }
        : { detailsCls: "inkswell-audit__section", bodyCls: "inkswell-audit__body" });
      if ("path" in scope && details.instanceOf(HTMLDetailsElement)) {
        details.ontoggle = () => {
          if (details.isConnected) scope.remember(check, details.open);
        };
      }
    }
    if (this.busy) {
      all.setText(t("audit.style.scanning"));
      el.querySelectorAll("button, input").forEach(b => b.setAttribute("disabled", ""));
    }
  }

  private replaceAll(host: HTMLElement, groups: Group[], find: string, replace: string, entryId?: string) {
    const targets = groups.map(g => ({
      ...g, hits: g.hits.filter(h => h.entryId === entryId)
    })).filter(g => g.hits.length);
    if (!targets.length) return;
    const button = host.createEl("button", { text: t("search.replace.button") });
    button.onclick = () => new ReplaceConfirmModal(this.app, {
      find, replace, scenes: targets.length,
      matches: targets.reduce((sum, g) => sum + g.hits.length, 0), scope: "path" in this.scope ? "scene" : "draft", needsAck: false
    }, () => void this.replace(targets)).open();
  }

  private form(host: HTMLElement, project: Project, entries: StyleEntry[]) {
    const save = (op: (current: StyleEntry[]) => StyleEntry[]) => {
      const file = this.app.vault.getFileByPath(project.vaultPath);
      return file ? tryFileOp(() => updateStyleEntries(this.app, file, op), t("audit.style.saveFailed")) : null;
    };
    for (const entry of entries) {
      const row = host.createDiv({ cls: "inkswell-audit__stylerow" });
      row.createSpan({ cls: "inkswell-audit__stylecanon", text: entry.canonical });
      row.createSpan({ cls: muted, text: t("audit.style.not", { list: entry.variants.join(", ") }) });
      this.replaceAll(row, this.results.spelling ?? [], entry.variants.join(", "), entry.canonical, entry.id);
      const del = row.createEl("button", { cls: "clickable-icon", text: "×" });
      del.setAttribute("aria-label", t("audit.style.remove", { name: entry.canonical }));
      del.onclick = () => void save(cur => cur.filter(e => e.id !== entry.id));
      row.oncontextmenu = event => {
        event.preventDefault();
        event.stopPropagation();
        if (this.busy) return;
        const menu = new Menu();
        menu.addItem(item => item.setTitle(t("common.edit")).setIcon("pencil").onClick(() => {
          if (!row.isConnected) return;
          this.editingId = entry.id;
          this.inputs = [entry.canonical, entry.variants.join(", ")];
          this.redraw();
          const input = this.container?.querySelector<HTMLInputElement>(".inkswell-audit__styleadd input");
          input?.focus();
          input?.select();
        }));
        menu.showAtMouseEvent(event);
      };
    }
    const form = host.createDiv({ cls: "inkswell-audit__styleadd" });
    const field = (slot: number, placeholder: string) => {
      const input = form.createEl("input", { type: "text" });
      input.value = this.inputs[slot] ?? "";
      input.oninput = () => { this.inputs = [...this.inputs]; this.inputs[slot] = input.value; };
      input.placeholder = placeholder;
      input.setAttribute("aria-label", placeholder);
      return input;
    };
    const preferred = field(0, t("audit.style.preferred"));
    const variants = field(1, t("audit.style.avoid"));
    const id = this.editingId;
    const reset = () => {
      this.editingId = undefined;
      this.inputs = [];
      this.redraw();
    };
    const submit = form.createEl("button", { text: t(id ? "common.save" : "audit.style.add") });
    submit.onclick = () => {
      const canonical = preferred.value.trim();
      if (!canonical) return;
      const forms = [...new Set(variants.value.split(",").map(v => v.trim()).filter(Boolean))];
      const inputs = this.inputs;
      submit.disabled = true;
      const pending = save(cur => id
        ? editSpelling(cur, id, canonical, forms)
        : [...cur, { id: newStyleId(), canonical, kind: "spelling", variants: forms }]);
      if (!pending) {
        submit.disabled = false;
        return;
      }
      void pending.then(result => {
        submit.disabled = false;
        if (result !== null && this.inputs === inputs) reset();
      });
    };
    if (id) form.createEl("button", { text: t("common.cancel") }).onclick = reset;
  }

  private row(host: HTMLElement, group: Group, hit: Finding) {
    const row = host.createDiv({ cls: "inkswell-editing__row" });
    const link = row.createEl("button", { cls: "inkswell-editing__excerpt" });
    link.createSpan({ cls: muted, text: hit.canonical ? hit.verify + " → " + hit.canonical :
      t(hit.missing === "open" ? "editing.open" : "editing.close", { mark: hit.mark ?? "" }) });
    const excerpt = link.createDiv();
    excerpt.appendText(group.body.slice(Math.max(0, hit.from - 55), hit.from));
    excerpt.createEl("mark", { text: hit.verify });
    excerpt.appendText(group.body.slice(hit.to, hit.to + 55));
    link.onclick = () => {
      const from = toLf(group.body.slice(0, hit.from)).length;
      this.jump(group.path, { from, to: from + hit.verify.length, verify: hit.verify });
    };
    if (hit.canonical) row.createEl("button", { text: t("editing.replace") }).onclick =
      () => void this.replace([{ ...group, hits: [hit] }]);
  }

  private async scan(project: Project, entries: StyleEntry[], selected: Check[]) {
    if (this.busy) return;
    this.busy = true;
    const results = this.results;
    const rules = this.rules;
    this.redraw();
    const found: Record<Check, Group[]> = { spelling: [], punctuation: [], quotes: [] };
    try {
      const paths = new Map<string, string>();
      const scope = this.scope;
      for (const scene of project.scenes) {
        if (scene.path && (!("path" in scope) || scene.path === scope.path)) paths.set(scene.path, scene.title);
      }
      if ("open" in scope) await this.saveOpen([...paths.keys()]);
      for (const [path, title] of paths) {
        const file = this.app.vault.getFileByPath(path);
        if (!file) throw new Error(path);
        const text = "path" in scope ? scope.editor()?.getValue() : await this.app.vault.cachedRead(file);
        if (text === undefined) throw new Error(path);
        const { body } = splitFrontmatter(text);
        const prose = maskEditingProse(body, maskMarkdown);
        const marks = selected.some(c => c !== "spelling") ? scanMarks(prose) : undefined;
        for (const check of selected) {
          const hits = check === "spelling" ? spelling(body, prose, entries) : marks![check];
          if (hits.length) found[check].push({ path, title, body, hits });
        }
      }
      if (selected.includes("quotes")) this.quoteLimit = quotePage;
      for (const check of selected) if (check !== "spelling" || rules === this.rules) results[check] = found[check];
    } catch (error) {
      console.error(error);
      new Notice(t("editing.error"));
    } finally {
      this.busy = false;
      this.redraw();
    }
  }

  private async replace(targets: Group[]) {
    // Confirmation may outlive a draft switch or rule change.
    const reviewed = new Set([...(this.results.spelling ?? []), ...(this.results.quotes ?? [])].flatMap(g => g.hits));
    if (this.busy || targets.some(g => g.hits.some(h => !reviewed.has(h)))) return;
    if ("path" in this.scope) {
      const editor = this.scope.editor();
      const [target] = targets;
      if (!editor || targets.length !== 1 || target.path !== this.scope.path) return;
      const { frontmatter, body } = splitFrontmatter(editor.getValue());
      const { applied, body: updated } = replaceReviewed(body, target.body, target.hits);
      if (!applied.length) {
        new Notice(t("editing.stale"));
        return;
      }
      const pos = (offset: number) => editor.offsetToPos(frontmatter.length + offset);
      editor.transaction({ changes: applied.map(h => ({ from: pos(h.from), to: pos(h.to), text: h.canonical! })) });
      // Move surviving reviewed ranges without launching another scan.
      for (const check of checks) {
        const group = this.results[check]?.[0];
        if (!group || group.body !== body) continue;
        let index = 0, shift = 0;
        group.hits = group.hits.flatMap(h => {
          while (index < applied.length && applied[index].to <= h.from) {
            const change = applied[index++];
            shift += change.canonical!.length - change.verify.length;
          }
          if (index < applied.length && applied[index].from < h.to) return [];
          return [{ ...h, from: h.from + shift, to: h.to + shift }];
        });
        group.body = updated;
      }
      this.redraw();
      return;
    }
    this.busy = true;
    const results = this.results;
    const draft = this.draft;
    const entries = this.current()?.inkswell?.styleSheet?.entries ?? [];
    const rules = this.rules;
    this.redraw();
    let replaced = 0, changed = 0, failed = 0;
    const total = targets.reduce((n, g) => n + g.hits.length, 0);
    try {
      await this.saveOpen(targets.map(g => g.path));
      for (const target of targets) {
        const file = this.app.vault.getFileByPath(target.path);
        if (!file || draft !== this.draft || rules !== this.rules) continue;
        try {
          let applied: Finding[] = [];
          const text = await this.app.vault.process(file, current => {
            // A writer can resume typing after the initial save during a long batch.
            let dirty = false;
            this.app.workspace.iterateAllLeaves(({ view }) => {
              if (view instanceof MarkdownView && view.file === file && toLf(view.editor.getValue()) !== toLf(current)) dirty = true;
            });
            if (dirty) return current;
            const { frontmatter, body } = splitFrontmatter(current);
            const result = replaceReviewed(body, target.body, target.hits);
            applied = result.applied;
            return frontmatter + result.body;
          });
          if (!applied.length) continue;
          changed++;
          replaced += applied.length;
          const { body } = splitFrontmatter(text);
          const prose = maskEditingProse(body, maskMarkdown);
          const marks = scanMarks(prose);
          for (const check of checks) {
            const group = results[check]?.find(g => g.path === target.path);
            if (!group) continue;
            const fresh = check === "spelling" ? spelling(body, prose, entries) : marks[check];
            group.body = body;
            group.hits = fresh;
          }
        } catch (error) {
          console.error(error);
          failed += target.hits.length;
        }
      }
      const parts = [tp("search.replace.done", changed, { replaced })];
      const skipped = total - replaced - failed;
      if (skipped) parts.push(t("search.replace.skipped", { count: skipped }));
      if (failed) parts.push(t("search.replace.failed", { count: failed }));
      new Notice(parts.join(" · "));
    } catch {
      new Notice(t("search.replace.saveFailed"));
    } finally {
      this.busy = false;
      this.redraw();
    }
  }
}
