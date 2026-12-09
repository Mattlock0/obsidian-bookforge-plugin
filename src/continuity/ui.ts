import { App, FuzzySuggestModal, Menu, Modal, Notice, setIcon, Setting, TFile } from "obsidian";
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

function showDirection(parent: HTMLElement, direction: Direction, label = false): void {
  const icon = parent.createSpan({ cls: "inkswell-continuity-direction-icon" });
  setIcon(icon, directionIcon(direction));
  if (label) {
    icon.setAttribute("aria-hidden", "true");
    parent.createSpan({ text: t(directions[direction]) });
  } else {
    icon.setAttrs({ role: "img", "aria-label": t(directions[direction]), title: t(directions[direction]) });
  }
}

function directionControl(parent: HTMLElement, direction: Direction, change: (value: Direction) => void): void {
  const control = parent.createEl("button", {
    cls: "dropdown inkswell-continuity-direction-control", type: "button",
    attr: { "aria-haspopup": "menu", "aria-label": t("continuity.direction") },
  });
  const selectDirection = (choice: Direction) => {
    direction = choice;
    control.empty();
    control.setAttribute("aria-label", t("continuity.currentDirection", { direction: t(directions[choice]) }));
    showDirection(control, choice, true);
  };
  selectDirection(direction);
  control.onclick = () => {
    const menu = new Menu();
    for (const choice of directionOptions) {
      menu.addItem((item) => item.setTitle(t(directions[choice])).setIcon(directionIcon(choice)).setChecked(choice === direction).onClick(() => {
        selectDirection(choice);
        change(choice);
      }));
    }
    const at = control.getBoundingClientRect();
    menu.showAtPosition({ x: at.left, y: at.bottom });
  };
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

function formatMarkerValue(stream: ContinuityStream, value: number): string {
  const formatted = formatNumber(value, { maximumSignificantDigits: 17 });
  return stream.unit ? t("continuity.numericValue", { value: formatted, unit: stream.unit }) : formatted;
}

function markerSummary(stream: ContinuityStream, marker: MarkerValue): string {
  if (marker.type === "text" || marker.value === undefined) return marker.description ?? "";
  return [formatMarkerValue(stream, marker.value), marker.description].filter(Boolean).join(" · ");
}

function renderMarkerSummary(parent: HTMLElement, stream: ContinuityStream, marker: MarkerValue, direction?: Direction): void {
  parent.addClass("inkswell-continuity-summary");
  const actual = marker.type === "text" ? marker.direction : direction;
  if (actual) showDirection(parent, actual);
  const summary = markerSummary(stream, marker);
  if (summary) parent.createSpan({ text: summary });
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
  let number = marker?.type === "numeric" && marker.value !== undefined ? String(marker.value) : "";
  let direction: Direction = marker?.type === "text" ? marker.direction : "stable";
  if (stream.type === "numeric") {
    textField(parent, t("continuity.content"), number, (value) => { number = value; }, true);
  } else {
    directionControl(new Setting(parent).setName(t("continuity.direction")).controlEl, direction, (value) => { direction = value; });
  }
  const label = t(stream.type === "text" ? "continuity.content" : "continuity.notes");
  new Setting(parent).setName(label).addTextArea((input) => {
    input.setValue(description).onChange((value) => { description = value; });
    input.inputEl.setAttribute("aria-label", label);
  });
  return (): MarkerValue | undefined => {
    const note = description.trim();
    const value = Number(number);
    if (stream.type === "numeric" &&
      (parent.querySelector<HTMLInputElement>('input[type="number"]')?.validity.badInput ||
        (number.trim() && !Number.isFinite(value)))) {
      new Notice(t("continuity.invalidMarker"));
      return;
    }
    return stream.type === "text" ? { type: "text", description: note, direction } :
      { type: "numeric", ...(number.trim() ? { value } : {}), ...(note ? { description: note } : {}) };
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
    const initial = destination?.type === "numeric" && destination.value === undefined ? source?.marker ?? destination :
      destination ?? source?.marker;
    this.readMarker = markerFields(parent, stream, initial, description);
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
    renderMarkerSummary(new Setting(parent).setName(label).descEl, stream, marker);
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
        renderMarkerSummary(row.createEl("p"), stream, marker, direction);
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
  private draft?: { name: string; content: string; direction: Direction };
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
        const direction = marker.type === "numeric" && marker.value !== undefined ?
          continuityHistory(stream, scenes).find((entry) => entry.scene.id === scene.id)?.direction : undefined;
        this.renderRow(rows, app, project, streams, scene.id, renderRows, stream, marker, direction);
      }
      if (this.draft) this.renderRow(rows, app, project, streams, scene.id, renderRows);
      add.disabled = !!this.draft;
    };
    this.refreshRows = renderRows;
    add.onclick = () => {
      this.draft = { name: "", content: "", direction: "stable" };
      renderRows();
      rows.querySelector<HTMLElement>(".inkswell-continuity-scene-row:last-child input")?.focus();
    };
    renderRows();
  }

  private renderRow(
    rows: HTMLElement, app: App, project: Project, streams: ContinuityStream[], scene: string, refresh: () => void,
    stream?: ContinuityStream, marker?: ContinuityMarker, direction?: Direction,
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
    const available = streams.filter((item) => item.id !== stream?.id && (!stream || stream.type === item.type) &&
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
      create.hidden = !name || name === originalName || options.has(name) || stream?.type === "numeric" ||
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
        const value: MarkerValue = current ?? (target?.type === "numeric" ? { type: "numeric" } :
          { type: "text", direction: draft?.direction ?? "stable", description: draft?.content.trim() ?? "" });
        const id = target?.id ?? newListItemId("stream");
        const edit: ContinuityEdit = current && stream ?
          { kind: "moveMarker", id: stream.id, to: id, marker: current, ...(target ? {} : { name }) } :
          target ? { kind: "saveMarker", id, scene, value, expected: null } :
            { kind: "create", id, name, type: value.type, marker: { ...value, scene } };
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
    const dropdown = picker.createEl("button", {
      type: "button", cls: "clickable-icon",
      attr: { "aria-label": t("continuity.select"), "aria-haspopup": "menu" },
    });
    tag(dropdown, "stream-dropdown");
    setIcon(dropdown, "chevron-down");
    dropdown.onclick = () => {
      const menu = new Menu();
      if (originalName) menu.addItem((item) => item.setTitle(originalName).setChecked(true));
      for (const name of options.keys()) menu.addItem((item) => item.setTitle(name).onClick(() => choose(name)));
      if (createName) menu.addItem((item) => item.setTitle(create.textContent ?? "").onClick(() => choose(createName, true)));
      if (!originalName && !options.size && !createName) {
        input.focus();
        return;
      }
      const at = picker.getBoundingClientRect();
      menu.showAtPosition({ x: at.left, y: at.bottom }, picker.doc);
    };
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
    const contentLabel = t("continuity.content");
    const contentAttr = { "aria-label": contentLabel, placeholder: contentLabel };
    if (marker?.type === "numeric") {
      if (direction) showDirection(row, direction);
      const content = row.createEl("input", { type: "number", attr: contentAttr });
      tag(content, "content");
      content.step = "any";
      content.value = marker.value === undefined ? "" : String(marker.value);
      content.onchange = () => {
        if (content.validity.badInput) return;
        const value = content.value === "" ? undefined : content.valueAsNumber;
        update({ type: "numeric", value });
      };
      const label = t("continuity.notes");
      const notes = row.createEl("input", { type: "text", attr: { "aria-label": label, placeholder: label } });
      tag(notes, "explanation");
      notes.value = marker.description ?? "";
      notes.onchange = () => {
        const description = notes.value.trim();
        update({ type: "numeric", description: description || undefined });
      };
      return;
    }
    const directionRow = row.createDiv();
    directionControl(directionRow, marker?.direction ?? draft?.direction ?? "stable", (value) => {
      if (draft) draft.direction = value;
      update({ type: "text", direction: value });
    });
    const content = row.createEl("textarea", { cls: "inkswell-inspector__textarea inkswell-continuity-content", attr: contentAttr });
    content.rows = 2;
    tag(content, "content");
    content.value = marker?.description ?? draft?.content ?? "";
    content.oninput = () => { if (draft) draft.content = content.value; };
    content.onchange = () => {
      const description = content.value.trim();
      update({ type: "text", description });
    };
  }
}

function openPoint(app: App, point: Point): void {
  const file = point.scene.path && app.vault.getAbstractFileByPath(point.scene.path);
  if (file instanceof TFile) openScene(app, file);
}

function renderGraph(
  parent: HTMLElement, app: App, stream: ContinuityStream, points: Point[], sceneCount: number,
  selectPoint: (point: Point) => void, editPoint: (point: Point) => void,
): Map<string, HTMLElement> {
  const nodes = new Map<string, HTMLElement>();
  if (!points.length) return nodes;
  const scroll = parent.createDiv({ cls: "inkswell-continuity-scroll" });
  const graph = scroll.createDiv({ cls: "inkswell-continuity-graph" });
  const plotted = points.filter((point) => point.value !== undefined);
  graph.setCssProps({ "--inkswell-continuity-min-width": `${continuityGraphMinWidth(plotted, sceneCount)}rem` });
  const values = plotted.flatMap(({ value }) => value === undefined ? [] : [value]);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const scale = Math.max(Math.abs(min), Math.abs(max), 1);
  const span = max / scale - min / scale;
  const xAt = (number: number) => sceneCount > 1 ? (number - 1) / (sceneCount - 1) * 100 : 50;
  const yAt = (value: number) => span ? 100 * (max / scale - value / scale) / span : 50;
  const svg = graph.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("inkswell-continuity-line");
  let segment: string[] = [];
  const draw = () => {
    if (segment.length > 1) {
      const line = svg.ownerDocument.createElementNS(svg.namespaceURI, "polyline");
      line.setAttribute("points", segment.join(" "));
      svg.appendChild(line);
    }
    segment = [];
  };
  for (const point of points) {
    if (point.value === undefined) draw();
    else segment.push(`${xAt(point.number)},${yAt(point.value)}`);
  }
  draw();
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
  const ticks = new Set<number>();
  if (values.length) {
    ticks.add(min);
    if (span && stream.type === "text") {
      const step = Math.max(1, Math.ceil((max - min) / 4));
      for (let value = min + step; value < max; value += step) ticks.add(value);
    } else if (span) {
      for (let index = 1; index < 4; index++) ticks.add((min / scale + span * index / 4) * scale);
    }
    ticks.add(max);
  }
  for (const level of ticks) {
    const magnitude = Math.abs(level);
    const scientific = magnitude >= 1e7 || (magnitude > 0 && magnitude < 1e-3);
    const tick = graph.createSpan({
      cls: "inkswell-continuity-y-tick",
      text: formatNumber(level, scientific ? { notation: "scientific", maximumSignificantDigits: 4 } :
        { maximumSignificantDigits: 8 }),
    });
    tick.setCssProps({ "--inkswell-continuity-tick": `${yAt(level)}%` });
  }
  if (stream.unit) graph.createSpan({ cls: "inkswell-continuity-unit", text: stream.unit });
  const details = parent.createDiv({ cls: "inkswell-continuity-details", attr: { "aria-live": "polite" } });

  for (const point of plotted) {
    if (point.value === undefined) continue;
    const label = sceneLabel(point.number, point.scene.title);
    const summary = [point.direction && t(directions[point.direction]), markerSummary(stream, point.marker)].filter(Boolean).join(" ? ");
    const button = graph.createEl("button", {
      cls: "inkswell-continuity-point", type: "button",
      attr: { "aria-label": `${label}. ${summary}`, "aria-keyshortcuts": "Shift+Enter" },
    });
    nodes.set(point.scene.id, button);
    button.setCssProps({ left: `${xAt(point.number)}%`, top: `${yAt(point.value)}%` });
    const open = () => openPoint(app, point);
    const show = (touch = isMobileApp()) => {
      selectPoint(point);
      details.empty();
      details.createEl("strong", { text: label });
      renderMarkerSummary(details.createSpan(), stream, point.marker, point.direction);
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
    const highlight = (id: string) => {
      if (highlighted) {
        rows.get(highlighted)?.card.removeClass("is-highlighted");
        nodes.get(highlighted)?.removeClass("is-highlighted");
      }
      highlighted = id;
      rows.get(id)?.card.addClass("is-highlighted");
      nodes.get(id)?.addClass("is-highlighted");
    };
    const nodes = renderGraph(graph, this.app, stream, points, scenes.length,
      (point) => highlight(point.scene.id), (point) => rows.get(point.scene.id)?.edit());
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
      card.addEventListener("focusin", () => highlight(point.scene.id));
      const header = card.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__header" });
      const title = header.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__title" });
      title.createSpan({ cls: "inkswell-beat__name", text: point.scene.title });
      if (point.direction) showDirection(title, point.direction);
      const actions = header.createDiv({ cls: "inkswell-continuity-actions" });
      actions.createEl("button", { type: "button", text: t("continuity.openScene") }).onclick = () => openPoint(this.app, point);
      actions.createEl("button", { type: "button", text: t("continuity.editMarker") }).onclick = edit;
      const marker = point.marker;
      if (marker.type === "numeric" && marker.value !== undefined) {
        card.createDiv({ cls: "inkswell-beat__blurb", text: formatMarkerValue(stream, marker.value) });
      }
      if (marker.description) card.createDiv({ cls: "inkswell-beat__blurb", text: marker.description });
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
      renderMarkerSummary(details.descEl, stream, marker);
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
