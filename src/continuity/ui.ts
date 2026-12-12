import { App, DropdownComponent, FuzzySuggestModal, Modal, Notice, setIcon, Setting, TFile } from "obsidian";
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
  patchContinuityMarker,
  type ContinuityEdit,
  type ContinuityMarker,
  type ContinuityStream,
  type Direction,
  type MarkerPatch,
  type MarkerValue,
} from "./model";

const directions = {
  rising: "continuity.rising",
  falling: "continuity.falling",
  stable: "continuity.stable",
} as const;
const directionOptions = ["rising", "falling", "stable"] as const;

function directionIcon(direction: Direction): string {
  if (direction === "stable") return "equal";
  return direction === "rising" ? "trending-up" : "trending-down";
}

function showDirection(parent: HTMLElement, direction: Direction): void {
  const icon = parent.createSpan({ cls: "inkswell-continuity-direction-icon" });
  setIcon(icon, directionIcon(direction));
  icon.setAttrs({ role: "img", "aria-label": t(directions[direction]), title: t(directions[direction]) });
}

function directionControl(parent: HTMLElement, direction: Direction, change: (value: Direction) => void): HTMLSelectElement {
  const control = new DropdownComponent(parent);
  control.selectEl.setAttribute("aria-label", t("continuity.direction"));
  for (const choice of directionOptions) control.addOption(choice, t(directions[choice]));
  control.setValue(direction).onChange((value) => change(value as Direction));
  return control.selectEl;
}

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

function renderMarkerSummary(parent: HTMLElement, marker: MarkerValue): void {
  parent.addClass("inkswell-continuity-summary");
  showDirection(parent, marker.direction);
  if (marker.development) parent.createSpan({ text: marker.development });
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

class StreamModal extends FormModal {
  private name: string;

  constructor(app: App, private project: Project, private stream?: ContinuityStream) {
    super(app);
    this.name = stream?.name ?? "";
  }

  protected renderForm(parent: HTMLElement): void {
    this.titleEl.setText(this.stream ? t("common.edit") : t("continuity.new"));
    const label = t("continuity.name");
    new Setting(parent).setName(label).addText((input) => {
      input.setValue(this.name).onChange((value) => { this.name = value; });
      input.inputEl.setAttribute("aria-label", label);
    });
  }

  protected async submit(): Promise<boolean> {
    if (!this.name.trim()) {
      new Notice(t("continuity.required"));
      return false;
    }
    const stream = this.stream;
    if (!stream) {
      return save(this.app, this.project, {
        kind: "create", id: newListItemId("stream"), name: this.name,
      });
    }
    const name = this.name.trim();
    return name === stream.name || save(this.app, this.project, { kind: "edit", id: stream.id, name });
  }
}

type Reattachment = { stream: ContinuityStream; marker: ContinuityMarker };
const blank = { id: "", name: "" };

function markerFields(parent: HTMLElement, marker?: MarkerValue, development = marker?.development ?? "") {
  let direction = marker?.direction ?? "stable";
  directionControl(new Setting(parent).setName(t("continuity.direction")).controlEl, direction, (value) => { direction = value; });
  const label = t("continuity.development");
  new Setting(parent).setName(label).addTextArea((input) => {
    input.setValue(development).onChange((value) => { development = value; });
    input.inputEl.setAttribute("aria-label", label);
  });
  return (): MarkerValue => ({ development: development.trim(), direction });
}

class MarkerModal extends FormModal {
  protected cta = null;
  private stream?: ContinuityStream;
  private scene: string;
  private readMarker?: () => MarkerValue;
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
      this.renderOriginal(parent, t("continuity.sourceMarker", { title: sceneTitle(source.marker.cutFrom ?? source.marker.scene) }), source.marker);
      if (destination) this.renderOriginal(parent, t("continuity.destinationMarker", { title: sceneTitle(this.scene) }), destination);
    }
    const development = [destination?.development, source?.marker.development].filter(Boolean).join("\n\n");
    this.readMarker = markerFields(parent, destination ?? source?.marker, development);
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

  private renderOriginal(parent: HTMLElement, label: string, marker: ContinuityMarker): void {
    renderMarkerSummary(new Setting(parent).setName(label).descEl, marker);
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
      for (const { scene, number, marker } of points) {
        const row = list.createEl("li");
        if (scene.path) {
          const link = sceneNoteLink(row, app, scene.path, sceneLabel(number, scene.title), "inkswell-continuity-link");
          link.addEventListener("click", () => modal.close());
        }
        renderMarkerSummary(row.createEl("p"), marker);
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
      this.current?.node.querySelector("textarea")?.focus();
      return;
    }
    this.close();
    const node = parent.createDiv({ cls: "inkswell-continuity-editor" });
    this.current = { scene, stream: stream.id, node };
    node.createEl("strong", { text: label });
    const read = markerFields(node, marker);
    const development = node.querySelector("textarea");
    if (development) tagField(development, `continuity:${project.vaultPath}:${scene}:${stream.id}:TEXTAREA`);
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
        run(() => submit({ kind: "saveMarker", id: stream.id, scene, value, expected: marker ?? null }));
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
    development?.focus();
  }
}

let streamListId = 0;

function streamLabels(streams: ContinuityStream[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const stream of streams) counts.set(stream.name, (counts.get(stream.name) ?? 0) + 1);
  const used = new Set(counts.keys());
  return new Map(streams.map(({ id, name }) => {
    if (counts.get(name) === 1) return [id, name];
    let number = 1;
    let label = t("continuity.duplicateStream", { name, number: formatNumber(number) });
    while (used.has(label)) label = t("continuity.duplicateStream", { name, number: formatNumber(++number) });
    used.add(label);
    return [id, label];
  }));
}

export class SceneContinuitySection {
  private context?: string;
  private draft?: { name: string; development: string; direction: Direction };
  private refreshRows?: () => void;

  render(parent: HTMLElement, app: App, project: Project | undefined, path: string): void {
    const context = project && JSON.stringify([project.vaultPath, path]);
    if (context !== this.context) this.draft = undefined;
    this.context = context;
    this.refreshRows = undefined;
    if (!project) return;
    const scenes = manuscript(project);
    const scene = scenes.find((entry) => entry.path === path);
    if (!scene) return;
    const streams = continuityStreams(project.inkswell?.continuity);
    const field = parent.createDiv({ cls: "inkswell-inspector__field" });
    field.createDiv({ cls: "inkswell-inspector__label", text: t("nav.tab.continuity") });
    const host = field.createDiv({ cls: "inkswell-inspector__control" });
    const rows = host.createDiv();
    const add = host.createEl("button", { type: "button", cls: "inkswell-inspector__open", text: t("continuity.addMarker") });
    const renderRows = () => {
      rows.empty();
      for (const stream of streams) {
        const marker = stream.markers.find((entry) => entry.scene === scene.id);
        if (!marker) continue;
        this.renderRow(rows, app, project, streams, scene.id, renderRows, stream, marker);
      }
      if (this.draft) this.renderRow(rows, app, project, streams, scene.id, renderRows);
      add.disabled = !!this.draft;
    };
    this.refreshRows = renderRows;
    add.onclick = () => {
      this.draft = { name: "", development: "", direction: "stable" };
      renderRows();
      rows.querySelector<HTMLElement>(".inkswell-continuity-scene-row:last-child input")?.focus();
    };
    renderRows();
  }

  private renderRow(
    rows: HTMLElement, app: App, project: Project, streams: ContinuityStream[], scene: string, refresh: () => void,
    stream?: ContinuityStream, marker?: ContinuityMarker,
  ): void {
    const draft = stream ? undefined : this.draft;
    const row = rows.createDiv({ cls: "inkswell-inspector__field inkswell-continuity-scene-row" });
    const header = row.createDiv({ cls: "inkswell-inspector__pair inkswell-continuity-scene-stream" });
    const picker = header.createDiv({ cls: "inkswell-continuity-stream-picker" });
    const input = picker.createEl("input", {
      type: "text", attr: { "aria-label": t("continuity.stream"), placeholder: t("continuity.stream") },
    });
    const tag = (el: HTMLElement, field: string) => tagField(el, `scene:continuity:${stream?.id ?? ":new"}:${field}`);
    tag(input, "stream");
    const list = row.createEl("datalist");
    list.id = `inkswell-continuity-stream-${streamListId++}`;
    input.setAttribute("list", list.id);
    const available = streams.filter((item) => item.id !== stream?.id &&
      !item.markers.some((entry) => entry.scene === scene));
    const names = streamLabels(streams);
    const options = new Map(available.map((item) => [names.get(item.id) ?? item.name, item]));
    const originalName = stream && (names.get(stream.id) ?? stream.name);
    input.value = originalName ?? draft?.name ?? "";
    for (const name of options.keys()) list.createEl("option", { value: name });
    const create = row.createEl("button", { type: "button", cls: "inkswell-continuity-create" });
    create.hidden = true;
    const createOption = list.createEl("option");
    let createName = "";
    const updateCreate = () => {
      if (createName && input.value === createOption.value) return;
      const name = input.value.trim();
      create.hidden = !name || name === originalName || options.has(name) ||
        streams.some((item) => item.name.toLowerCase() === name.toLowerCase());
      createName = create.hidden ? "" : name;
      createOption.disabled = create.hidden;
      createOption.value = createName ? t("continuity.createNamed", { name: createName }) : "";
      create.setText(createOption.value);
    };
    let current = marker;
    let pending = Promise.resolve();
    const queue = (action: () => Promise<void>) => { pending = pending.then(action); };
    const choose = (name: string, createNew = false) => {
      if (!name) return;
      queue(async () => {
        const target = options.get(name);
        if (!target && !createNew) return;
        const value: MarkerValue = current ?? { direction: draft?.direction ?? "stable", development: draft?.development.trim() ?? "" };
        const id = target?.id ?? newListItemId("stream");
        const edit: ContinuityEdit = current && stream ?
          { kind: "moveMarker", id: stream.id, to: id, marker: current, ...(target ? {} : { name }) } :
          target ? { kind: "saveMarker", id, scene, value, expected: null } :
            { kind: "create", id, name, marker: { ...value, scene } };
        if (await save(app, project, edit)) {
          if (draft && this.draft === draft) {
            this.draft = undefined;
            this.refreshRows?.();
          }
          row.remove();
        } else if (originalName) {
          input.value = originalName;
          updateCreate();
        }
      });
    };
    input.oninput = () => {
      if (draft) draft.name = input.value;
      updateCreate();
    };
    input.onchange = () => {
      if (createName && input.value === createOption.value) {
        input.value = createName;
        choose(createName, true);
      } else {
        const name = input.value.trim();
        if (options.has(name)) choose(name);
        else if (create.hidden && originalName) input.value = originalName;
      }
    };
    input.onkeydown = (event) => {
      if (event.key !== "Enter" || create.hidden) return;
      event.preventDefault();
      choose(createName, true);
    };
    create.onclick = () => choose(createName, true);
    updateCreate();
    header.createEl("button", { type: "button", text: t("common.delete") }).onclick = () => {
      if (!stream) {
        this.draft = undefined;
        refresh();
        return;
      }
      queue(async () => {
        if (current && await save(app, project, { kind: "removeMarker", id: stream.id, scene, expected: current })) row.remove();
      });
    };
    const update = (patch: MarkerPatch) => {
      if (!stream) return;
      queue(async () => {
        if (!current) return;
        if (await save(app, project, { kind: "patchMarker", id: stream.id, scene, patch })) {
          current = patchContinuityMarker(current, patch) ?? current;
        }
      });
    };
    const developmentLabel = t("continuity.development");
    const developmentAttr = { "aria-label": developmentLabel, placeholder: developmentLabel };
    const directionRow = row.createDiv();
    const direction = directionControl(directionRow, marker?.direction ?? draft?.direction ?? "stable", (value) => {
      if (draft) draft.direction = value;
      update({ direction: value });
    });
    tag(direction, "direction");
    const development = row.createEl("textarea", { cls: "inkswell-inspector__textarea inkswell-continuity-development", attr: developmentAttr });
    development.rows = 2;
    tag(development, "development");
    development.value = marker?.development ?? draft?.development ?? "";
    development.oninput = () => { if (draft) draft.development = development.value; };
    development.onchange = () => {
      update({ development: development.value.trim() });
    };
  }
}

function openPoint(app: App, point: Point): void {
  const file = point.scene.path && app.vault.getAbstractFileByPath(point.scene.path);
  if (file instanceof TFile) openScene(app, file);
}

function renderGraph(
  parent: HTMLElement, app: App, points: Point[], sceneCount: number,
  selectPoint: (point?: Point) => void, editPoint: (point: Point) => void,
): Map<string, HTMLElement> {
  const nodes = new Map<string, HTMLElement>();
  if (!points.length) return nodes;
  const scroll = parent.createDiv({ cls: "inkswell-continuity-scroll" });
  const graph = scroll.createDiv({ cls: "inkswell-continuity-graph" });
  graph.setCssProps({ "--inkswell-continuity-min-width": `${continuityGraphMinWidth(points, sceneCount)}rem` });
  const values = points.map(({ value }) => value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const xAt = (number: number) => sceneCount > 1 ? (number - 1) / (sceneCount - 1) * 100 : 50;
  const yAt = (value: number) => span ? 100 * (max - value) / span : 50;
  const svg = graph.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("inkswell-continuity-line");
  if (points.length > 1) {
    const line = svg.ownerDocument.createElementNS(svg.namespaceURI, "polyline");
    line.setAttribute("points", points.map(({ number, value }) => `${xAt(number)},${yAt(value)}`).join(" "));
    svg.appendChild(line);
  }
  graph.appendChild(svg);

  const xStep = Math.max(1, Math.ceil((sceneCount - 1) / 5));
  for (let number = 1; number <= sceneCount; number += xStep) {
    const tick = graph.createSpan({ cls: "inkswell-continuity-x-tick", text: formatNumber(number) });
    tick.setCssProps({ "--inkswell-continuity-tick": `${xAt(number)}%` });
  }
  if ((sceneCount - 1) % xStep) {
    const tick = graph.createSpan({ cls: "inkswell-continuity-x-tick", text: formatNumber(sceneCount) });
    tick.setCssProps({ "--inkswell-continuity-tick": "100%" });
  }

  graph.createSpan({ cls: "inkswell-continuity-level", text: t("continuity.level") });
  const ticks = new Set([min]);
  const step = Math.max(1, Math.ceil(span / 4));
  for (let level = min + step; level < max; level += step) ticks.add(level);
  ticks.add(max);
  for (const level of ticks) {
    const tick = graph.createSpan({ cls: "inkswell-continuity-y-tick", text: formatNumber(level) });
    tick.setCssProps({ "--inkswell-continuity-tick": `${yAt(level)}%` });
  }
  parent.addClass("inkswell-continuity-plot");
  const preview = parent.createDiv({ cls: "inkswell-continuity-preview", attr: { "aria-hidden": "true" } });
  preview.hidden = true;
  let active: HTMLElement | undefined;
  const hide = () => {
    if (!active) return;
    active = undefined;
    preview.hidden = true;
    selectPoint();
  };
  scroll.onscroll = hide;
  preview.onpointerleave = (event) => {
    if (event.pointerType !== "touch" && event.relatedTarget !== active) hide();
  };

  for (const point of points) {
    const label = sceneLabel(point.number, point.scene.title);
    const summary = [label, t(directions[point.direction]), point.marker.development].filter(Boolean).join(". ");
    const button = graph.createEl("button", {
      cls: "inkswell-continuity-point", type: "button",
      attr: { "aria-keyshortcuts": "Shift+Enter" },
    });
    // Obsidian turns aria-label into a second tooltip. Use the button's text for its accessible name.
    button.createSpan({ cls: "inkswell-continuity-point__label", text: summary });
    nodes.set(point.scene.id, button);
    button.setCssProps({ left: `${xAt(point.number)}%`, top: `${yAt(point.value)}%` });
    const open = () => openPoint(app, point);
    const show = () => {
      active = button;
      selectPoint(point);
      preview.empty();
      if (point.marker.development) preview.createDiv({ text: point.marker.development });
      preview.createDiv({ cls: "inkswell-continuity-preview__scene", text: point.scene.title });
      preview.hidden = false;
      preview.scrollTop = 0;

      // Anchor outside the horizontal scroller so the preview can extend over the list.
      const bounds = parent.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      const left = rect.left + (rect.width - preview.offsetWidth) / 2 - bounds.left;
      const above = rect.top >= preview.offsetHeight && rect.top > button.win.innerHeight - rect.bottom;
      // Overlap the round hit area slightly so the pointer can enter a scrollable preview.
      const edge = above ? rect.top - preview.offsetHeight + 5 : rect.bottom - 5;
      preview.setCssProps({
        left: Math.max(0, Math.min(left, bounds.width - preview.offsetWidth)) + "px",
        top: edge - bounds.top + "px",
      });
    };
    let touch = isMobileApp();
    button.onpointerdown = (event) => { touch = event.pointerType === "touch"; };
    button.onpointerenter = (event) => { if (event.pointerType !== "touch") show(); };
    button.onpointerleave = (event) => {
      if (event.pointerType === "touch" || active !== button) return;
      const next = event.relatedTarget;
      if (next && "nodeType" in next && preview.contains(next as Node)) return;
      hide();
    };
    button.onfocus = show;
    button.onblur = () => { if (active === button) hide(); };
    button.onkeydown = (event) => {
      if (event.key === "Escape") hide();
      if (event.key !== "Enter" || !event.shiftKey) return;
      event.preventDefault();
      editPoint(point);
    };
    button.onclick = () => { if (touch) { button.focus(); show(); } else open(); };
  }
  return nodes;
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
    let mounted = false;
    const graph = parent.createDiv();
    const cards = parent.createDiv({ cls: "inkswell-continuity-cards" });
    const rows = new Map<string, { card: HTMLElement; edit: () => void }>();
    let previous: Point | undefined;
    let highlighted: string | undefined;
    const highlight = (id?: string) => {
      if (highlighted) {
        rows.get(highlighted)?.card.removeClass("is-highlighted");
        nodes.get(highlighted)?.removeClass("is-highlighted");
      }
      highlighted = id;
      if (!id) return;
      rows.get(id)?.card.addClass("is-highlighted");
      nodes.get(id)?.addClass("is-highlighted");
    };
    const nodes = renderGraph(graph, this.app, points, scenes.length,
      (point) => highlight(point?.scene.id), (point) => rows.get(point.scene.id)?.edit());
    for (const point of points) {
      const gap = previous ? point.number - previous.number - 1 : 0;
      previous = point;
      if (gap > 0) {
        const connector = cards.createDiv({ cls: "inkswell-continuity-gap" });
        connector.setCssProps({ "--inkswell-continuity-gap-height": `${1.75 + Math.min(gap, 8) * 0.25}rem` });
        connector.createSpan({ text: tp("continuity.gap", gap) });
      }
      const card = cards.createDiv({ cls: "inkswell-continuity-card" });
      const edit = () => this.editor.open(card, this.app, project, stream, point.scene.id, point.scene.title, point.marker);
      rows.set(point.scene.id, { card, edit });
      card.onpointerenter = () => highlight(point.scene.id);
      card.onpointerleave = () => { if (highlighted === point.scene.id) highlight(); };
      card.addEventListener("focusout", () => { if (highlighted === point.scene.id) highlight(); });
      card.addEventListener("focusin", () => highlight(point.scene.id));
      const header = card.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__header" });
      const title = header.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__title" });
      showDirection(title, point.direction);
      title.createSpan({ cls: "inkswell-beat__name", text: point.scene.title });
      const actions = header.createDiv({ cls: "inkswell-continuity-actions" });
      actions.createEl("button", { type: "button", text: t("continuity.openScene") }).onclick = () => openPoint(this.app, point);
      actions.createEl("button", { type: "button", text: t("continuity.editMarker") }).onclick = edit;
      const marker = point.marker;
      if (marker.development) card.createDiv({ cls: "inkswell-beat__blurb", text: marker.development });
      mounted = this.editor.mount(card, point.scene.id, stream.id) || mounted;
    }
    const cut = stream.markers.filter((marker) => !active.has(marker.scene));
    if (cut.length) parent.createEl("h3", { text: t("continuity.cut") });
    for (const marker of cut) {
      const details = new Setting(parent).setName(sceneTitle(marker.cutFrom ?? marker.scene))
        .addButton((button) => button.setButtonText(t("continuity.reattach"))
          .setDisabled(!scenes.some((scene) => scene.id))
          .onClick(() => new MarkerModal(this.app, project, "", { stream, marker }).open()))
        .addButton((button) => button.setButtonText(t("common.remove"))
          .onClick(() => void save(this.app, project, { kind: "removeMarker", id: stream.id, scene: marker.scene })));
      renderMarkerSummary(details.descEl, marker);
    }
    const assignment = parent.createDiv({ cls: "inkswell-continuity-assignment" });
    const assign = assignment.createEl("button", { type: "button", cls: "mod-cta", text: t("continuity.assignScene") });
    assign.disabled = !available.length;
    assign.onclick = () => new ContinuityPicker(this.app, t("continuity.pickScene"), available, (id) => {
      if (this.projectPath === project.vaultPath && this.selected === stream.id) this.chooseScene?.(id);
    }).open();
    const addForm = assignment.createDiv();
    this.chooseScene = (id) => {
      const choice = available.find((entry) => entry.id === id);
      if (choice) this.editor.open(addForm, this.app, project, stream, id, choice.name);
    };
    if (!available.some(({ id }) => this.editor.mount(addForm, id, stream.id)) && !mounted) this.editor.close();
  }

  private async deleteStream(project: Project, stream: ContinuityStream): Promise<void> {
    const confirmed = await confirmDelete(this.app, tp("continuity.delete", stream.markers.length, { name: stream.name }));
    if (confirmed) {
      await save(this.app, project, { kind: "delete", id: stream.id, expectedCount: stream.markers.length });
    }
  }
}
