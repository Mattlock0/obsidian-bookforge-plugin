import { App, FuzzySuggestModal, Modal, Notice, Setting, TFile } from "obsidian";
import { formatNumber, t, tp } from "../i18n";
import { FormModal } from "../lib/form-modal";
import { tagField } from "../lib/focus-preserve";
import { newListItemId } from "../lib/list-override";
import { tryFileOp } from "../lib/notify";
import { isMobileApp } from "../lib/platform";
import { updateContinuity } from "../projects/index-writer";
import type { Project } from "../projects/types";
import { confirmDelete, openScene, sceneNoteLink } from "../scenes/scene-actions";
import {
  continuityGraphMinWidth,
  continuityHistory,
  continuitySceneRef,
  continuityStreams,
  type ContinuityEdit,
  type ContinuityMarker,
  type ContinuityStream,
  type Direction,
  type MarkerValue,
} from "./model";

const directions = {
  rising: "continuity.rising",
  falling: "continuity.falling",
  stable: "continuity.stable",
} as const;

function manuscript(project: Project) {
  if (project.draft.format === "single") {
    return [{ id: ".", title: project.draft.title, path: project.vaultPath }];
  }
  return project.scenes.map(({ path, title }) => ({
    id: path ? continuitySceneRef(project.vaultPath, path) : "", title, path,
  }));
}

function sceneTitle(path: string): string {
  return (path.split("/").pop() ?? path).replace(/\.md$/, "");
}

function sceneLabel(number: number, title: string): string {
  return t("continuity.scene", { number: formatNumber(number), title });
}

function markerSummary(stream: ContinuityStream, marker: MarkerValue, direction?: Direction): string {
  if (marker.type === "text") return `${t(directions[marker.direction])} · ${marker.description}`;
  const value = formatNumber(marker.value, { maximumSignificantDigits: 17 });
  const display = stream.unit ? t("continuity.numericValue", { value, unit: stream.unit }) : value;
  return [display, direction && t(directions[direction]), marker.description].filter(Boolean).join(" · ");
}

async function save(app: App, project: Project, edit: ContinuityEdit): Promise<boolean> {
  const file = app.vault.getAbstractFileByPath(project.vaultPath);
  if (!(file instanceof TFile)) {
    new Notice(t("continuity.changed"));
    return false;
  }
  const changed = await tryFileOp(() => updateContinuity(app, file, edit), t("continuity.failed"));
  if (changed === false) new Notice(t("continuity.changed"));
  return changed === true;
}

function select(
  parent: HTMLElement, label: string, options: readonly { id: string; name: string }[],
  value: string, onChange: (value: string) => void
): void {
  new Setting(parent).setName(label).addDropdown((dropdown) => {
    for (const option of options) dropdown.addOption(option.id, option.name);
    dropdown.setValue(value).onChange(onChange);
    dropdown.selectEl.setAttribute("aria-label", label);
  });
}

function textField(parent: HTMLElement, label: string, value: string, onChange: (text: string) => void, numeric = false): void {
  new Setting(parent).setName(label).addText((input) => {
    if (numeric) {
      input.inputEl.type = "number";
      input.inputEl.step = "any";
    }
    input.setValue(value).onChange(onChange);
    input.inputEl.setAttribute("aria-label", label);
  });
}

class StreamModal extends FormModal {
  private name: string;
  private type: ContinuityStream["type"];
  private unit: string;

  constructor(app: App, private project: Project, private stream?: ContinuityStream) {
    super(app);
    this.name = stream?.name ?? "";
    this.type = stream?.type ?? "text";
    this.unit = stream?.unit ?? "";
  }

  protected renderForm(parent: HTMLElement): void {
    this.titleEl.setText(this.stream ? t("common.edit") : t("continuity.new"));
    textField(parent, t("continuity.name"), this.name, (value) => { this.name = value; });
    const units = parent.createDiv();
    const renderUnit = () => { units.hidden = this.type !== "numeric"; };
    if (this.stream?.markers.length) {
      new Setting(parent).setName(t("continuity.type")).setDesc(t(this.type === "text" ? "continuity.text" : "continuity.numeric"));
    } else {
      select(parent, t("continuity.type"), [
        { id: "text", name: t("continuity.text") }, { id: "numeric", name: t("continuity.numeric") },
      ], this.type, (type) => {
        this.type = type === "numeric" ? "numeric" : "text";
        renderUnit();
      });
    }
    parent.appendChild(units);
    textField(units, t("continuity.unit"), this.unit, (value) => { this.unit = value; });
    renderUnit();
  }

  protected async submit(): Promise<boolean> {
    if (!this.name.trim()) {
      new Notice(t("continuity.required"));
      return false;
    }
    const stream = this.stream;
    if (!stream) {
      return save(this.app, this.project, {
        kind: "create", id: newListItemId("stream"), name: this.name, type: this.type, unit: this.unit,
      });
    }
    const name = this.name.trim();
    const unit = this.unit.trim();
    const patch = {
      ...(name !== stream.name ? { name } : {}),
      ...(this.type !== stream.type ? { type: this.type } : {}),
      ...(this.type === "numeric" && unit !== (stream.unit ?? "") ? { unit } : {}),
    };
    return Object.keys(patch).length === 0 || save(this.app, this.project, { kind: "edit", id: stream.id, patch });
  }
}

type Reattachment = { stream: ContinuityStream; marker: ContinuityMarker };
const blank = { id: "", name: "" };

function markerFields(parent: HTMLElement, stream: ContinuityStream, marker?: MarkerValue, description = marker?.description ?? "") {
  let number = marker?.type === "numeric" ? String(marker.value) : "";
  let direction: Direction = marker?.type === "text" ? marker.direction : "stable";
  if (stream.type === "numeric") {
    textField(parent, t("continuity.value"), number, (value) => { number = value; }, true);
  } else {
    const options = (["rising", "falling", "stable"] as const).map((id) => ({ id, name: t(directions[id]) }));
    select(parent, t("continuity.direction"), options, direction, (value) => {
      direction = value === "rising" || value === "falling" ? value : "stable";
    });
  }
  const label = t(stream.type === "text" ? "continuity.description" : "continuity.notes");
  new Setting(parent).setName(label).addTextArea((input) => {
    input.setValue(description).onChange((value) => { description = value; });
    input.inputEl.setAttribute("aria-label", label);
  });
  return (): MarkerValue | undefined => {
    const note = description.trim();
    const value = Number(number);
    if (stream.type === "text" ? !note : !number.trim() || !Number.isFinite(value)) {
      new Notice(t("continuity.invalidMarker"));
      return;
    }
    return stream.type === "text" ? { type: "text", description: note, direction } :
      { type: "numeric", value, ...(note ? { description: note } : {}) };
  };
}

class MarkerModal extends FormModal {
  protected cta = null;
  private stream?: ContinuityStream;
  private scene: string;
  private readMarker?: () => MarkerValue | undefined;
  private destination?: ContinuityMarker;

  constructor(app: App, private project: Project, path = "", private source?: Reattachment) {
    super(app);
    this.scene = path;
    this.stream = source?.stream;
  }

  protected renderForm(parent: HTMLElement): void {
    const scenes = manuscript(this.project);
    const streams = continuityStreams(this.project.inkswell?.continuity);
    const source = this.source;
    this.titleEl.setText(t(source ? "continuity.reattach" : "continuity.update"));
    if (!streams.length) {
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    if (!source) {
      const number = scenes.findIndex((entry) => entry.id === this.scene) + 1;
      parent.createEl("p", { text: sceneLabel(number, scenes[number - 1]?.title ?? sceneTitle(this.scene)) });
    }
    const fields = parent.createDiv();
    const render = () => this.renderMarker(fields);
    if (source) {
      select(parent, t("continuity.destination"), [
        { id: "", name: t("continuity.destination") },
        ...scenes.flatMap(({ id, title }, index) => id ? [{ id, name: sceneLabel(index + 1, title) }] : []),
      ], this.scene, (id) => {
        this.scene = id;
        render();
      });
    } else {
      select(parent, t("continuity.stream"), [{ ...blank, name: t("continuity.select") }, ...streams], "", (id) => {
        this.stream = streams.find((stream) => stream.id === id);
        render();
      });
    }
    parent.appendChild(fields);
    render();
  }

  private renderMarker(parent: HTMLElement): void {
    parent.empty();
    const stream = this.stream;
    const source = this.source;
    if (!stream || !this.scene) return;
    const destination = stream.markers.find((marker) => marker.scene === this.scene);
    this.destination = destination;
    if (source) {
      this.renderOriginal(parent, t("continuity.sourceMarker", { title: sceneTitle(source.marker.cutFrom ?? source.marker.scene) }), stream, source.marker);
      if (destination) this.renderOriginal(parent, t("continuity.destinationMarker", { title: sceneTitle(this.scene) }), stream, destination);
    }
    const description = [destination?.description, source?.marker.description].filter(Boolean).join("\n\n");
    this.readMarker = markerFields(parent, stream, destination ?? source?.marker, description);
    const buttons = new Setting(parent)
      .addButton((button) => button.setButtonText(t(source && destination ? "continuity.combine" : "common.save"))
        .setCta().onClick(() => void this.trySubmit()))
      .addButton((button) => button.setButtonText(t("common.cancel")).onClick(() => this.close()));
    if (destination && !source) {
      buttons.addButton((button) => button.setButtonText(t("continuity.removeMarker")).onClick(() => {
        void this.trySubmit(() => save(this.app, this.project, {
          kind: "removeMarker", id: stream.id, scene: this.scene, expected: destination,
        }));
      }));
    }
  }

  private renderOriginal(parent: HTMLElement, label: string, stream: ContinuityStream, marker: ContinuityMarker): void {
    new Setting(parent).setName(label).setDesc(markerSummary(stream, marker));
  }

  protected async submit(): Promise<boolean> {
    const stream = this.stream;
    if (!stream || !this.scene) return false;
    const marker = this.readMarker?.();
    if (!marker) return false;
    const source = this.source;
    return save(this.app, this.project, source ?
      { kind: "reattach", id: stream.id, from: source.marker, to: this.destination, scene: this.scene, value: marker } :
      { kind: "saveMarker", id: stream.id, scene: this.scene, value: marker, expected: this.destination ?? null });
  }
}

export function updateContinuityFromScene(app: App, project: Project, path: string): void {
  new MarkerModal(app, project, continuitySceneRef(project.vaultPath, path)).open();
}

export function queryContinuityFromScene(app: App, project: Project, path: string): void {
  const modal = new Modal(app);
  const scenes = manuscript(project);
  const cutoff = scenes.findIndex((scene) => scene.path === path) + 1;
  if (!cutoff) return;
  const streams = continuityStreams(project.inkswell?.continuity);
  modal.titleEl.setText(t("continuity.query"));
  const parent = modal.contentEl;
  parent.createEl("p", { text: t("continuity.through", { number: formatNumber(cutoff), title: scenes[cutoff - 1].title }) });
  if (!streams.length) {
    parent.createEl("p", { text: t("continuity.none") });
  } else {
    const result = parent.createDiv();
    const show = (id: string) => {
      result.empty();
      const stream = streams.find((entry) => entry.id === id);
      if (!stream) return;
      const points = continuityHistory(stream, scenes, cutoff);
      if (!points.length) {
        result.createEl("p", { text: t("continuity.emptyQuery") });
        return;
      }
      const list = result.createEl("ol", { cls: "inkswell-continuity-history" });
      for (const { scene, number, marker, direction } of points) {
        const row = list.createEl("li");
        if (scene.path) {
          const link = sceneNoteLink(row, app, scene.path, sceneLabel(number, scene.title), "inkswell-continuity-link");
          link.addEventListener("click", () => modal.close());
        }
        row.createEl("p", { text: markerSummary(stream, marker, direction) });
      }
    };
    select(parent, t("continuity.stream"), streams, streams[0].id, show);
    parent.appendChild(result);
    show(streams[0].id);
  }
  modal.open();
}

type Point = ReturnType<typeof continuityHistory<ReturnType<typeof manuscript>[number]>>[number];

class ContinuityPicker extends FuzzySuggestModal<{ id: string; name: string }> {
  constructor(app: App, label: string, private options: { id: string; name: string }[], private choose: (id: string) => void) {
    super(app);
    this.setPlaceholder(label);
  }

  getItems() { return this.options; }
  getItemText(item: { name: string }) { return item.name; }
  onChooseItem(item: { id: string }) { queueMicrotask(() => this.choose(item.id)); }
}

class InlineMarkerEditor {
  private current?: { scene: string; stream: string; node: HTMLElement };

  mount(parent: HTMLElement, scene: string, stream: string): boolean {
    const current = this.current;
    if (!current || current.scene !== scene || current.stream !== stream) return false;
    parent.appendChild(current.node);
    return true;
  }

  close(): void {
    this.current?.node.remove();
    this.current = undefined;
  }

  open(parent: HTMLElement, app: App, project: Project, stream: ContinuityStream, scene: string, label: string, marker?: ContinuityMarker): void {
    if (!parent.isConnected) return;
    if (this.mount(parent, scene, stream.id)) {
      this.current?.node.querySelector<HTMLElement>("textarea, input, select")?.focus();
      return;
    }
    this.close();
    const node = parent.createDiv({ cls: "inkswell-continuity-editor" });
    this.current = { scene, stream: stream.id, node };
    node.createEl("strong", { text: label });
    const read = markerFields(node, stream, marker);
    node.querySelectorAll<HTMLElement>("input, textarea, select").forEach((field) => {
      tagField(field, `continuity:${project.vaultPath}:${scene}:${stream.id}:${field.tagName}`);
    });
    let busy = false;
    const submit = async (edit: ContinuityEdit) => {
      if (!await save(app, project, edit)) return;
      if (this.current?.node === node) this.close();
    };
    const run = (action: () => Promise<void>) => {
      if (busy) return;
      busy = true;
      void action().finally(() => { busy = false; });
    };
    const actions = new Setting(node)
      .addButton((button) => button.setButtonText(t("common.save")).setCta().onClick(() => {
        const value = read();
        if (value) run(() => submit({ kind: "saveMarker", id: stream.id, scene, value, expected: marker ?? null }));
      }))
      .addButton((button) => button.setButtonText(t("common.cancel")).onClick(() => {
        if (!busy) this.close();
      }));
    if (marker) {
      actions.addButton((button) => button.setButtonText(t("continuity.removeMarker")).onClick(() => {
        run(async () => {
          if (await confirmDelete(app, t("continuity.confirmMarkerRemoval", { stream: stream.name, scene: label }))) {
            await submit({ kind: "removeMarker", id: stream.id, scene, expected: marker });
          }
        });
      }));
    }
    (node.querySelector<HTMLElement>("input, textarea") ?? node.querySelector<HTMLElement>("select"))?.focus();
  }
}

export class SceneContinuitySection {
  private context?: string;
  private editor = new InlineMarkerEditor();
  private chooseStream?: (id: string) => void;

  render(parent: HTMLElement, app: App, project: Project | undefined, path: string): void {
    const context = project && JSON.stringify([project.vaultPath, path]);
    if (context !== this.context) this.editor.close();
    this.context = context;
    this.chooseStream = undefined;
    if (!project) return;
    const scene = manuscript(project).find((entry) => entry.path === path);
    if (!scene) {
      this.editor.close();
      return;
    }
    const section = parent.createEl("section", { cls: "inkswell-continuity-section" });
    section.createEl("h3", { text: t("nav.tab.continuity") });
    const streams = continuityStreams(project.inkswell?.continuity);
    if (!streams.length) {
      section.createEl("p", { text: t("continuity.none") });
      this.editor.close();
      return;
    }
    const available = streams.filter((stream) => !stream.markers.some((marker) => marker.scene === scene.id));
    new Setting(section).addButton((button) => button.setButtonText(t("continuity.addMarker"))
      .setDisabled(!available.length).onClick(() => {
        new ContinuityPicker(app, t("continuity.select"), available, (id) => {
          if (context === this.context) this.chooseStream?.(id);
        }).open();
      }));
    const addForm = section.createDiv();
    this.chooseStream = (id) => {
      const stream = available.find((entry) => entry.id === id);
      if (stream) this.editor.open(addForm, app, project, stream, scene.id, stream.name);
    };
    let mounted = available.some((stream) => this.editor.mount(addForm, scene.id, stream.id));
    for (const stream of streams) {
      const marker = stream.markers.find((entry) => entry.scene === scene.id);
      if (!marker) continue;
      const row = section.createDiv({ cls: "inkswell-continuity-card" });
      new Setting(row).setName(stream.name).setDesc(markerSummary(stream, marker))
        .addButton((button) => button.setButtonText(t("continuity.editMarker"))
          .onClick(() => this.editor.open(row, app, project, stream, scene.id, stream.name, marker)));
      mounted = this.editor.mount(row, scene.id, stream.id) || mounted;
    }
    if (!mounted) this.editor.close();
  }
}

function openPoint(app: App, point: Point): void {
  const file = point.scene.path && app.vault.getAbstractFileByPath(point.scene.path);
  if (file instanceof TFile) openScene(app, file);
}

function renderGraph(
  parent: HTMLElement, app: App, stream: ContinuityStream, points: Point[], sceneCount: number,
  selectPoint: (point: Point) => void, editPoint: (point: Point) => void,
): void {
  if (!points.length) {
    return;
  }
  const scroll = parent.createDiv({ cls: "inkswell-continuity-scroll" });
  const graph = scroll.createDiv({ cls: "inkswell-continuity-graph" });
  graph.setCssProps({ "--inkswell-continuity-min-width": `${continuityGraphMinWidth(points, sceneCount)}rem` });
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const scale = Math.max(Math.abs(min), Math.abs(max), 1);
  const span = max / scale - min / scale;
  const positions = points.map(({ number, value }) => ({
    x: sceneCount > 1 ? (number - 1) / (sceneCount - 1) * 100 : 50,
    y: span ? 100 * (max / scale - value / scale) / span : 50,
  }));
  const svg = graph.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("inkswell-continuity-line");
  const line = svg.ownerDocument.createElementNS(svg.namespaceURI, "polyline");
  line.setAttribute("points", positions.map(({ x, y }) => `${x},${y}`).join(" "));
  svg.appendChild(line);
  graph.appendChild(svg);
  if (stream.type === "numeric") {
    const scaleLabels = graph.createDiv({ cls: "inkswell-continuity-scale" });
    scaleLabels.createSpan({ text: formatNumber(max, { maximumSignificantDigits: 17 }) });
    if (min !== max) scaleLabels.createSpan({ text: formatNumber(min, { maximumSignificantDigits: 17 }) });
  }
  const axis = parent.createDiv({ cls: "inkswell-continuity-axis" });
  axis.createSpan({ text: t("continuity.range", { first: formatNumber(1), last: formatNumber(sceneCount) }) });
  const details = parent.createDiv({ cls: "inkswell-continuity-details", attr: { "aria-live": "polite" } });

  points.forEach((point, index) => {
    const label = sceneLabel(point.number, point.scene.title);
    const summary = markerSummary(stream, point.marker, point.direction);
    const button = graph.createEl("button", {
      cls: "inkswell-continuity-point", type: "button",
      attr: { "aria-label": `${label}. ${summary}`, "aria-keyshortcuts": "Shift+Enter" },
    });
    button.setCssProps({ left: `${positions[index].x}%`, top: `${positions[index].y}%` });
    const open = () => openPoint(app, point);
    const show = (touch = isMobileApp()) => {
      selectPoint(point);
      details.empty();
      details.createEl("strong", { text: label });
      details.createEl("span", { text: summary });
      if (touch) {
        details.createEl("button", { type: "button", text: t("continuity.openScene") }).onclick = open;
      }
      details.createEl("button", { type: "button", text: t("continuity.editMarker") }).onclick = () => editPoint(point);
    };
    let touch = isMobileApp();
    button.onpointerdown = (event) => { touch = isMobileApp() || event.pointerType === "touch"; };
    button.onpointerenter = () => show();
    button.onfocus = () => show(touch);
    button.onkeydown = (event) => {
      if (event.key !== "Enter" || !event.shiftKey) return;
      event.preventDefault();
      editPoint(point);
    };
    button.onclick = () => { if (touch) show(true); else open(); };
  });
}

export class ContinuityPanel {
  private projectPath?: string;
  private selected?: string;
  private editor = new InlineMarkerEditor();
  private chooseScene?: (id: string) => void;

  constructor(private app: App) {}

  render(parent: HTMLElement, project: Project | null): void {
    this.chooseScene = undefined;
    if (this.projectPath !== project?.vaultPath) {
      this.projectPath = project?.vaultPath;
      this.selected = undefined;
      this.editor.close();
    }
    if (!project) {
      parent.createEl("p", { text: t("continuity.noProject") });
      return;
    }
    const streams = continuityStreams(project.inkswell?.continuity);
    const toolbar = parent.createDiv({ cls: "inkswell-continuity-toolbar" });
    const controls = toolbar.createDiv({ cls: "inkswell-continuity-stream-controls" });
    const add = toolbar.createEl("button", { type: "button", text: t("continuity.new"), cls: "mod-cta" });
    add.onclick = () => new StreamModal(this.app, project).open();
    if (!streams.length) {
      this.editor.close();
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    const content = parent.createDiv();
    const actions = controls.createDiv({ cls: "inkswell-continuity-actions" });
    const show = (id: string) => {
      if (id !== this.selected) this.editor.close();
      this.selected = id;
      content.empty();
      actions.empty();
      const stream = streams.find((entry) => entry.id === id);
      if (!stream) return;
      actions.createEl("button", { type: "button", text: t("common.edit") }).onclick =
        () => new StreamModal(this.app, project, stream).open();
      actions.createEl("button", { type: "button", text: t("common.delete") }).onclick =
        () => void this.deleteStream(project, stream);
      this.renderStream(content, project, stream);
    };
    const current = streams.find((entry) => entry.id === this.selected) ?? streams[0];
    const selector = controls.createEl("select", { cls: "dropdown", attr: { "aria-label": t("continuity.stream") } });
    for (const stream of streams) selector.createEl("option", { value: stream.id, text: stream.name });
    selector.value = current.id;
    selector.onchange = () => show(selector.value);
    controls.appendChild(actions);
    show(current.id);
  }

  private renderStream(parent: HTMLElement, project: Project, stream: ContinuityStream): void {
    const scenes = manuscript(project);
    const active = new Set(scenes.map((scene) => scene.id));
    const points = continuityHistory(stream, scenes);
    const assigned = new Set(stream.markers.map((marker) => marker.scene));
    const available = scenes.flatMap((scene, index) => scene.id && !assigned.has(scene.id) ?
      [{ id: scene.id, name: sceneLabel(index + 1, scene.title) }] : []);
    const assignment = parent.createDiv();
    new Setting(assignment).setDesc(available.length ? "" : t("continuity.noAssignableScenes"))
      .addButton((button) => button.setButtonText(t("continuity.assignScene")).setDisabled(!available.length)
        .onClick(() => new ContinuityPicker(this.app, t("continuity.pickScene"), available, (id) => {
          if (this.projectPath === project.vaultPath && this.selected === stream.id) this.chooseScene?.(id);
        }).open()));
    const addForm = assignment.createDiv();
    this.chooseScene = (id) => {
      const choice = available.find((entry) => entry.id === id);
      if (choice) this.editor.open(addForm, this.app, project, stream, id, choice.name);
    };
    let mounted = available.some(({ id }) => this.editor.mount(addForm, id, stream.id));
    const graph = parent.createDiv();
    const cards = parent.createDiv({ cls: "inkswell-continuity-cards" });
    const rows = new Map<string, { card: HTMLElement; edit: () => void }>();
    let previous: Point | undefined;
    let highlighted: HTMLElement | undefined;
    for (const point of points) {
      const gap = previous ? point.number - previous.number - 1 : 0;
      previous = point;
      if (gap > 0) {
        const connector = cards.createDiv({ cls: "inkswell-continuity-gap" });
        connector.setCssProps({ "--inkswell-continuity-gap-height": `${1.75 + Math.min(gap, 8) * 0.25}rem` });
        connector.createSpan({ text: tp("continuity.gap", gap) });
      }
      const label = sceneLabel(point.number, point.scene.title);
      const card = cards.createDiv({ cls: "inkswell-continuity-card" });
      const edit = () => this.editor.open(card, this.app, project, stream, point.scene.id, label, point.marker);
      rows.set(point.scene.id, { card, edit });
      new Setting(card).setName(label).setDesc(markerSummary(stream, point.marker, point.direction))
        .addButton((button) => button.setButtonText(t("continuity.openScene")).onClick(() => openPoint(this.app, point)))
        .addButton((button) => button.setButtonText(t("continuity.editMarker")).onClick(edit));
      mounted = this.editor.mount(card, point.scene.id, stream.id) || mounted;
    }
    if (!mounted) this.editor.close();
    renderGraph(graph, this.app, stream, points, scenes.length, (point) => {
      highlighted?.removeClass("is-highlighted");
      highlighted = rows.get(point.scene.id)?.card;
      highlighted?.addClass("is-highlighted");
    }, (point) => rows.get(point.scene.id)?.edit());

    const cut = stream.markers.filter((marker) => !active.has(marker.scene));
    if (cut.length) parent.createEl("h3", { text: t("continuity.cut") });
    for (const marker of cut) {
      new Setting(parent).setName(sceneTitle(marker.cutFrom ?? marker.scene)).setDesc(markerSummary(stream, marker))
        .addButton((button) => button.setButtonText(t("continuity.reattach"))
          .setDisabled(!scenes.some((scene) => scene.id))
          .onClick(() => new MarkerModal(this.app, project, "", { stream, marker }).open()))
        .addButton((button) => button.setButtonText(t("common.remove"))
          .onClick(() => void save(this.app, project, { kind: "removeMarker", id: stream.id, scene: marker.scene })));
    }
  }

  private async deleteStream(project: Project, stream: ContinuityStream): Promise<void> {
    const confirmed = await confirmDelete(this.app, tp("continuity.delete", stream.markers.length, { name: stream.name }));
    if (confirmed) {
      await save(this.app, project, { kind: "delete", id: stream.id, expectedCount: stream.markers.length });
    }
  }
}
