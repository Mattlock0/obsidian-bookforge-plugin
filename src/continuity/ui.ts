import { App, DropdownComponent, FuzzySuggestModal, Menu, Modal, Notice, setIcon, Setting, TFile } from "obsidian";
import { formatNumber, t, tp } from "../i18n";
import { FormModal } from "../lib/form-modal";
import type InkswellPlugin from "../../main";
import { attachRowMenu } from "../lib/row-menu";
import { commitFocusedField, tagField } from "../lib/focus-preserve";
import { newListItemId } from "../lib/list-override";
import { tryFileOp } from "../lib/notify";
import { isMobileApp } from "../lib/platform";
import { updateContinuity } from "../projects/index-writer";
import type { Project } from "../projects/types";
import { COLORS } from "../scenes/scene-meta-form";
import { addSceneMenuItems, confirmDelete, openScene, sceneNoteLink } from "../scenes/scene-actions";
import { mountChart } from "./chart";
import { MarkerSession } from "./marker-session";
import {
  continuityGraphMinWidth,
  continuityHistory,
  continuitySceneRef,
  continuityStreams,
  patchContinuityMarker,
  parseTension,
  startingTension,
  streamColor,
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

function tensionField(parent: HTMLElement, value: number): HTMLInputElement {
  const label = t("continuity.startingTension");
  const field = new Setting(parent).setName(label);
  const input = field.controlEl.createEl("input", { type: "text", attr: { "aria-label": label } });
  input.value = String(value);
  input.addEventListener("input", () => {
    const invalid = parseTension(input.value) === undefined;
    input.setAttribute("aria-invalid", String(invalid));
    field.setDesc(invalid ? t("continuity.invalidTension") : "");
  });
  return input;
}

class TensionModal extends Modal {
  private input?: HTMLInputElement;
  private timer?: number;
  private last: number;
  private pending = Promise.resolve();

  constructor(app: App, private project: Project, private stream: ContinuityStream) {
    super(app);
    this.last = startingTension(stream);
  }

  onOpen(): void {
    this.titleEl.setText(t("continuity.changeTension"));
    this.contentEl.createEl("strong", { text: this.stream.name });
    const input = tensionField(this.contentEl, this.last);
    this.input = input;
    input.oninput = () => {
      input.win.clearTimeout(this.timer);
      this.timer = input.win.setTimeout(() => this.flush(), 350);
    };
    const done = () => {
      if (parseTension(input.value) === undefined) input.focus();
      else this.close();
    };
    input.onkeydown = (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        done();
      }
    };
    new Setting(this.contentEl).addButton((button) => button.setButtonText(t("common.done")).setCta().onClick(done));
    input.focus();
    input.select();
  }

  private flush(): void {
    if (!this.input) return;
    this.input.win.clearTimeout(this.timer);
    const value = parseTension(this.input.value);
    if (value === undefined || value === this.last) return;
    this.last = value;
    this.pending = this.pending.then(async () => {
      await save(this.app, this.project, { kind: "edit", id: this.stream.id, startingTension: value });
    });
  }

  onClose(): void {
    this.flush();
    this.contentEl.empty();
  }
}

class StreamModal extends FormModal {
  protected cta = t("common.save");
  private name: string;
  private color?: string;
  private tension!: HTMLInputElement;

  constructor(app: App, private project: Project, private stream?: ContinuityStream) {
    super(app);
    this.name = stream?.name ?? "";
    this.color = stream && streamColor(stream);
  }

  protected renderForm(parent: HTMLElement): void {
    this.titleEl.setText(this.stream ? t("continuity.edit") : t("continuity.new"));
    const label = t("continuity.name");
    new Setting(parent).setName(label).addText((input) => {
      input.setValue(this.name).onChange((value) => { this.name = value; });
      input.inputEl.setAttribute("aria-label", label);
    });
    const colors = new Setting(parent).setName(t("scene.field.color"));
    const row = colors.controlEl.createDiv({ cls: "inkswell-inspector__swatches" });
    const swatches = new Map<string | undefined, HTMLButtonElement>();
    const selectColor = (color?: string) => {
      this.color = color;
      for (const [hex, button] of swatches) {
        button.toggleClass("is-selected", color === hex);
        button.setAttribute("aria-pressed", String(color === hex));
      }
    };
    colors.addColorPicker((picker) => {
      for (const color of [...COLORS, undefined]) {
        const button = row.createEl("button", { type: "button", cls: "inkswell-swatch",
          attr: { "aria-label": color ?? t("continuity.resetColor") } });
        if (color) button.setCssProps({ "--inkswell-swatch-color": color });
        else {
          button.addClass("inkswell-swatch--clear");
          setIcon(button, "x");
        }
        button.onclick = () => {
          selectColor(color);
          if (color) picker.setValue(color);
        };
        swatches.set(color, button);
      }
      picker.setValue(this.color ?? COLORS[0]).onChange(selectColor);
      selectColor(this.color);
    });
    colors.controlEl.querySelector("input")?.setAttribute("aria-label", t("continuity.customColor"));
    this.tension = tensionField(parent, this.stream ? startingTension(this.stream) : 0);
  }

  protected async submit(): Promise<boolean> {
    if (!this.name.trim()) {
      new Notice(t("continuity.required"));
      return false;
    }
    const tension = parseTension(this.tension.value);
    if (tension === undefined) {
      this.tension.focus();
      new Notice(t("continuity.invalidTension"));
      return false;
    }
    const stream = this.stream;
    if (!stream) {
      return save(this.app, this.project, {
        kind: "create", id: newListItemId("stream"), name: this.name, color: this.color, startingTension: tension,
      });
    }
    const name = this.name.trim();
    const edit: ContinuityEdit = { kind: "edit", id: stream.id };
    if (name !== stream.name) edit.name = name;
    if (this.color !== streamColor(stream)) edit.color = this.color ?? null;
    if (tension !== startingTension(stream)) edit.startingTension = tension;
    if (edit.name === undefined && edit.color === undefined && edit.startingTension === undefined) return true;
    return save(this.app, this.project, edit);
  }
}

async function removeMarker(app: App, project: Project, stream: ContinuityStream, marker: ContinuityMarker, scene: string) {
  if (!await confirmDelete(app, t("continuity.confirmMarkerRemoval", { stream: stream.name, scene }))) return false;
  return save(app, project, { kind: "removeMarker", id: stream.id, scene: marker.scene, expected: marker });
}

type MarkerTarget =
  | { scene: string; stream?: ContinuityStream; source?: undefined }
  | { stream: ContinuityStream; source: ContinuityMarker; scene?: undefined };

class MarkerModal extends FormModal {
  protected cta = null;
  private destination?: ContinuityMarker;
  private scene: string;
  private value?: MarkerValue;
  private session?: MarkerSession;

  constructor(app: App, private project: Project, private target: MarkerTarget) {
    super(app);
    this.scene = target.scene ?? "";
    if (!target.source) this.session = new MarkerSession(this.scene, (edit) => save(app, project, edit));
  }

  onClose(): void {
    commitFocusedField(this.contentEl);
    super.onClose();
  }

  protected renderForm(parent: HTMLElement): void {
    const scenes = manuscript(this.project);
    const streams = continuityStreams(this.project.inkswell?.continuity);
    const { source, stream } = this.target;
    const title = source ? sceneTitle(source.cutFrom ?? source.scene) :
      scenes.find((scene) => scene.id === this.scene)?.title ?? sceneTitle(this.scene);
    parent.createEl("h3", { text: t(source ? "continuity.reattachHeading" : "scene.edit.heading", { name: title }) });
    if (!streams.length) {
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    const labels = streamLabels(streams);
    const fields = parent.createDiv();
    if (stream) {
      parent.createEl("strong", { text: labels.get(stream.id) ?? stream.name });
      if (source) {
        select(parent, t("continuity.destination"), [
          { id: "", name: t("continuity.destination") },
          ...scenes.flatMap(({ id, title }, index) => id ? [{ id, name: sceneLabel(index + 1, title) }] : []),
        ], "", (id) => {
          this.scene = id;
          this.renderMarker(fields, stream, title);
        });
      } else this.renderMarker(fields, stream, title);
    } else {
      select(parent, t("continuity.stream"), [
        { id: "", name: t("continuity.select") },
        ...Array.from(labels, ([id, name]) => ({ id, name })),
      ], "", (id) => this.renderMarker(fields, streams.find((entry) => entry.id === id), title));
    }
    parent.appendChild(fields);
  }

  private renderMarker(parent: HTMLElement, stream: ContinuityStream | undefined, title: string): void {
    parent.empty();
    this.value = undefined;
    if (!stream || !this.scene) return;
    const source = this.target.source;
    const scene = this.scene;
    const entry = this.session?.select(stream);
    const destination = entry?.marker ?? stream.markers.find((marker) => marker.scene === scene);
    this.destination = destination;
    const value: MarkerValue = {
      direction: destination?.direction ?? source?.direction ?? "stable",
      development: [destination?.development, source?.development].filter(Boolean).join("\n\n"),
    };
    this.value = value;
    if (source) {
      renderMarkerSummary(new Setting(parent).setName(t("continuity.sourceMarker", { title })).descEl, source);
      if (destination) renderMarkerSummary(new Setting(parent).setName(t("continuity.destinationMarker", {
        title: sceneTitle(scene),
      })).descEl, destination);
    }

    const change = (patch: MarkerPatch) => {
      Object.assign(value, patch);
      void this.session?.patch(stream, patch).then(checkSaved);
    };
    const directionInput = directionControl(new Setting(parent).setName(t("continuity.direction")).controlEl, value.direction,
      (direction) => change({ direction }));
    const label = t("continuity.development");
    parent.createDiv({ cls: "inkswell-inspector__label", text: label });
    const input = parent.createEl("textarea", {
      cls: "inkswell-inspector__textarea inkswell-continuity-development", attr: { "aria-label": label },
    });
    input.rows = 4;
    input.value = value.development;
    input.onchange = () => change({ development: input.value.trim() });
    const actions = new Setting(parent);
    if (source) {
      actions.addButton((b) => b.setButtonText(t("common.cancel")).onClick(() => this.close()))
        .addButton((b) => b.setButtonText(t(destination ? "continuity.combine" : "continuity.reattach"))
          .setCta().onClick(() => void this.trySubmit()));
    } else if (entry) {
      void entry.pending.then(checkSaved);
      actions.addButton((b) => b.setButtonText(t("continuity.removeMarker")).onClick(() => {
        void this.trySubmit(async () => {
          return await entry.pending && removeMarker(this.app, this.project, stream, entry.marker, title);
        });
      })).addButton((b) => b.setButtonText(t("common.done")).setCta().onClick(() => this.close()));
    }
    input.focus();
    function checkSaved(ok: boolean) {
      if (ok || input.readOnly || !parent.contains(input)) return;
      directionInput.disabled = true;
      input.readOnly = true;
      actions.controlEl.querySelector("button")?.setAttribute("disabled", "");
      parent.createEl("p", { text: t("continuity.changed") });
    }
  }

  protected submit(): Promise<boolean> | false {
    const { source, stream } = this.target;
    if (!source || !this.value || !this.scene) return false;
    return save(this.app, this.project, {
      kind: "reattach", id: stream.id, from: source, to: this.destination, scene: this.scene, value: this.value,
    });
  }
}

export function updateContinuityFromScene(app: App, project: Project, path: string): void {
  new MarkerModal(app, project, { scene: continuitySceneRef(project.vaultPath, path) }).open();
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
  parent: HTMLElement, app: App, points: Point[], sceneCount: number, stream: ContinuityStream,
  changeTension: () => void,
  selectPoint: (point?: Point) => void, editPoint: (point: Point) => void,
) {
  const nodes = new Map<string, HTMLButtonElement>();
  if (!points.length) return { nodes, unmount: undefined };
  const scroll = parent.createDiv({ cls: "inkswell-continuity-scroll" });
  const graph = scroll.createDiv({ cls: "inkswell-continuity-graph" });
  const start = { number: points[0].number - 0.5, value: startingTension(stream) };
  const data = [start, ...points];
  graph.setCssProps({ "--inkswell-continuity-min-width": `${continuityGraphMinWidth(data, sceneCount)}rem` });
  parent.addClass("inkswell-continuity-plot");
  const preview = parent.createDiv({ cls: "popover inkswell-continuity-preview", attr: { "aria-hidden": "true" } });
  preview.hidden = true;
  let active: HTMLElement | undefined;
  const hide = () => {
    if (!active) return;
    active = undefined;
    preview.hidden = true;
    preview.oncontextmenu = null;
    selectPoint();
  };
  scroll.onscroll = hide;
  preview.onpointerleave = (event) => {
    if (event.pointerType !== "touch" && event.relatedTarget !== active) hide();
  };

  const buttons = [undefined, ...points].map((point) => {
    const summary = point ? [sceneLabel(point.number, point.scene.title), t(directions[point.direction]),
      point.marker.development].filter(Boolean).join(". ") : t("continuity.begins");
    const button = graph.doc.createElement("button");
    button.type = "button";
    button.addClass("clickable-icon", "inkswell-continuity-point");
    if (point) {
      button.setAttribute("aria-keyshortcuts", "Shift+Enter");
      setIcon(button, "circle");
      nodes.set(point.scene.id, button);
    } else {
      button.addClass("inkswell-continuity-start");
      setIcon(button, "astroid");
      button.setAttribute("aria-haspopup", "menu");
      button.oncontextmenu = (event) => {
        event.preventDefault();
        event.stopPropagation();
        hide();
        const menu = new Menu();
        menu.addItem((item) => item.setTitle(t("continuity.changeTension")).setIcon("sliders-horizontal").onClick(changeTension));
        menu.showAtMouseEvent(event);
      };
    }
    // Obsidian turns aria-label into a second tooltip. Use the button's text for its accessible name.
    button.createSpan({ cls: "inkswell-continuity-point__label", text: summary });
    const show = () => {
      active = button;
      preview.oncontextmenu = point ? null : button.oncontextmenu;
      selectPoint(point);
      preview.empty();
      if (point) {
        if (point.marker.development) preview.createDiv({ text: point.marker.development });
        preview.createDiv({ cls: "setting-item-description", text: point.scene.title });
      } else preview.createDiv({ text: t("continuity.begins") });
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
      if (!point || event.key !== "Enter" || !event.shiftKey) return;
      event.preventDefault();
      editPoint(point);
    };
    button.onclick = () => { if (touch) { button.focus(); show(); } else if (point) openPoint(app, point); };
    return button;
  });
  return { nodes, unmount: mountChart(graph, data, sceneCount, buttons) };
}

export class ContinuityPanel {
  private unmount?: () => void;

  unmountChart(): void {
    this.unmount?.();
    this.unmount = undefined;
  }

  private projectPath?: string;
  private selected?: string;
  constructor(private app: App, private plugin: InkswellPlugin) {}

  render(parent: HTMLElement, project: Project | null): void {
    if (this.projectPath !== project?.vaultPath) {
      this.projectPath = project?.vaultPath;
      this.selected = undefined;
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
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    const dot = controls.createSpan({ cls: "inkswell-continuity-color", attr: { "aria-hidden": "true" } });
    const content = parent.createDiv();
    const actions = controls.createDiv({ cls: "inkswell-continuity-actions" });
    const show = (id: string) => {
      this.selected = id;
      this.unmountChart();
      content.empty();
      actions.empty();
      const stream = streams.find((entry) => entry.id === id);
      if (!stream) return;
      const color = streamColor(stream) ?? "var(--interactive-accent)";
      dot.setCssProps({ "--inkswell-stream-color": color });
      content.setCssProps({ "--inkswell-stream-color": color });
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
    const { nodes, unmount } = renderGraph(graph, this.app, points, scenes.length, stream,
      () => new TensionModal(this.app, project, stream).open(),
      (point) => highlight(point?.scene.id), (point) => rows.get(point.scene.id)?.edit());
    this.unmount = unmount;
    for (const point of points) {
      const gap = previous ? point.number - previous.number - 1 : 0;
      previous = point;
      if (gap > 0) {
        const connector = cards.createDiv({ cls: "inkswell-continuity-gap" });
        connector.setCssProps({ "--inkswell-continuity-gap-height": `${1.75 + Math.min(gap, 8) * 0.25}rem` });
        connector.createSpan({ text: tp("continuity.gap", gap) });
      }
      const card = cards.createDiv({ cls: "inkswell-continuity-card" });
      const edit = () => new MarkerModal(this.app, project, { stream, scene: point.scene.id }).open();
      rows.set(point.scene.id, { card, edit });
      card.onpointerenter = () => highlight(point.scene.id);
      card.onpointerleave = () => { if (highlighted === point.scene.id) highlight(); };
      card.addEventListener("focusout", () => { if (highlighted === point.scene.id) highlight(); });
      card.addEventListener("focusin", () => highlight(point.scene.id));
      const header = card.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__header" });
      const title = header.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__title" });
      showDirection(title, point.direction);
      if (point.scene.path) sceneNoteLink(title, this.app, point.scene.path, point.scene.title, "inkswell-beat__name");
      else title.createSpan({ cls: "inkswell-beat__name", text: point.scene.title });
      const actions = header.createDiv({ cls: "inkswell-continuity-actions" });
      actions.createEl("button", { type: "button", text: t("continuity.editMarker") }).onclick = edit;
      const menu = () => this.markerMenu(project, stream, point, edit);
      attachRowMenu(card, actions, menu);
      const node = nodes.get(point.scene.id);
      if (node) node.oncontextmenu = (event) => {
        event.preventDefault();
        event.stopPropagation();
        menu().showAtMouseEvent(event);
      };
      const marker = point.marker;
      if (marker.development) card.createDiv({ cls: "inkswell-beat__blurb", text: marker.development });
    }
    const cut = stream.markers.filter((marker) => !active.has(marker.scene));
    if (cut.length) parent.createEl("h3", { text: t("continuity.cut") });
    for (const marker of cut) {
      const details = new Setting(parent).setName(sceneTitle(marker.cutFrom ?? marker.scene))
        .addButton((button) => button.setButtonText(t("continuity.reattach"))
          .setDisabled(!scenes.some((scene) => scene.id))
          .onClick(() => new MarkerModal(this.app, project, { stream, source: marker }).open()))
        .addButton((button) => button.setButtonText(t("common.remove"))
          .onClick(() => void removeMarker(this.app, project, stream, marker, sceneTitle(marker.cutFrom ?? marker.scene))));
      renderMarkerSummary(details.descEl, marker);
    }
    const assignment = parent.createDiv({ cls: "inkswell-continuity-assignment" });
    const assign = assignment.createEl("button", { type: "button", cls: "mod-cta", text: t("continuity.assignScene") });
    assign.disabled = !available.length;
    assign.onclick = () => new ContinuityPicker(this.app, t("continuity.pickScene"), available, (id) => {
      if (this.projectPath === project.vaultPath && this.selected === stream.id) {
        new MarkerModal(this.app, project, { scene: id, stream }).open();
      }
    }).open();
  }

  private markerMenu(project: Project, stream: ContinuityStream, point: Point, edit: () => void): Menu {
    const menu = new Menu();
    const { scene, marker } = point;
    const file = scene.path && this.app.vault.getAbstractFileByPath(scene.path);
    if (file instanceof TFile) {
      if (project.draft.format === "scenes" && file.path !== project.vaultPath) {
        addSceneMenuItems(menu, this.app, project, scene.title, file, { includeOpen: true, plugin: this.plugin });
      } else {
        menu.addItem((i) => i.setTitle(t("common.openInNewTab")).setIcon("file-text").onClick(() => openScene(this.app, file)));
      }
      menu.addSeparator();
    }
    menu.addItem((i) => i.setTitle(t("continuity.editMarker")).setIcon("pencil").onClick(edit));
    menu.addItem((i) => i.setTitle(t("continuity.removeMarker")).setIcon("unlink").onClick(() =>
      void removeMarker(this.app, project, stream, marker, scene.title)));
    return menu;
  }

  private async deleteStream(project: Project, stream: ContinuityStream): Promise<void> {
    const confirmed = await confirmDelete(this.app, tp("continuity.delete", stream.markers.length, { name: stream.name }));
    if (confirmed) {
      await save(this.app, project, { kind: "delete", id: stream.id, expectedCount: stream.markers.length });
    }
  }
}
