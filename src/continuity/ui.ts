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
  continuityMaps,
  patchContinuityMarker,
  parseTension,
  startingTension,
  mapColor,
  type ContinuityEdit,
  type ContinuityMarker,
  type ContinuityMap,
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

  constructor(app: App, private project: Project, private map: ContinuityMap) {
    super(app);
    this.last = startingTension(map);
  }

  onOpen(): void {
    this.titleEl.setText(t("continuity.changeTension"));
    this.contentEl.createEl("strong", { text: this.map.name });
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
      await save(this.app, this.project, { kind: "edit", id: this.map.id, startingTension: value });
    });
  }

  onClose(): void {
    this.flush();
    this.contentEl.empty();
  }
}

class MapModal extends FormModal {
  protected cta = t("common.save");
  private name: string;
  private color?: string;
  private tension!: HTMLInputElement;

  constructor(app: App, private project: Project, private map?: ContinuityMap) {
    super(app);
    this.name = map?.name ?? "";
    this.color = map && mapColor(map);
  }

  protected renderForm(parent: HTMLElement): void {
    this.titleEl.setText(this.map ? t("continuity.edit") : t("continuity.new"));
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
    this.tension = tensionField(parent, this.map ? startingTension(this.map) : 0);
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
    const map = this.map;
    if (!map) {
      return save(this.app, this.project, {
        kind: "create", id: newListItemId("map"), name: this.name, color: this.color, startingTension: tension,
      });
    }
    const name = this.name.trim();
    const edit: ContinuityEdit = { kind: "edit", id: map.id };
    if (name !== map.name) edit.name = name;
    if (this.color !== mapColor(map)) edit.color = this.color ?? null;
    if (tension !== startingTension(map)) edit.startingTension = tension;
    if (edit.name === undefined && edit.color === undefined && edit.startingTension === undefined) return true;
    return save(this.app, this.project, edit);
  }
}

async function removeMarker(app: App, project: Project, map: ContinuityMap, marker: ContinuityMarker, scene: string) {
  if (!await confirmDelete(app, t("continuity.confirmMarkerRemoval", { map: map.name, scene }))) return false;
  return save(app, project, { kind: "removeMarker", id: map.id, scene: marker.scene, expected: marker });
}

type MarkerTarget =
  | { scene: string; map?: ContinuityMap; source?: undefined }
  | { map: ContinuityMap; source: ContinuityMarker; scene?: undefined };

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
    const maps = continuityMaps(this.project.inkswell?.continuity);
    const { source, map } = this.target;
    const title = source ? sceneTitle(source.cutFrom ?? source.scene) :
      scenes.find((scene) => scene.id === this.scene)?.title ?? sceneTitle(this.scene);
    parent.createEl("h3", { text: t(source ? "continuity.reattachHeading" : "scene.edit.heading", { name: title }) });
    if (!maps.length) {
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    const labels = mapLabels(maps);
    const fields = parent.createDiv();
    if (map) {
      parent.createEl("strong", { text: labels.get(map.id) ?? map.name });
      if (source) {
        select(parent, t("continuity.destination"), [
          { id: "", name: t("continuity.destination") },
          ...scenes.flatMap(({ id, title }, index) => id ? [{ id, name: sceneLabel(index + 1, title) }] : []),
        ], "", (id) => {
          this.scene = id;
          this.renderMarker(fields, map, title);
        });
      } else this.renderMarker(fields, map, title);
    } else {
      select(parent, t("continuity.map"), [
        { id: "", name: t("continuity.select") },
        ...Array.from(labels, ([id, name]) => ({ id, name })),
      ], "", (id) => this.renderMarker(fields, maps.find((entry) => entry.id === id), title));
    }
    parent.appendChild(fields);
  }

  private renderMarker(parent: HTMLElement, map: ContinuityMap | undefined, title: string): void {
    parent.empty();
    this.value = undefined;
    if (!map || !this.scene) return;
    const source = this.target.source;
    const scene = this.scene;
    const entry = this.session?.select(map);
    const destination = entry?.marker ?? map.markers.find((marker) => marker.scene === scene);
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
      void this.session?.patch(map, patch).then(checkSaved);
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
          return await entry.pending && removeMarker(this.app, this.project, map, entry.marker, title);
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
    const { source, map } = this.target;
    if (!source || !this.value || !this.scene) return false;
    return save(this.app, this.project, {
      kind: "reattach", id: map.id, from: source, to: this.destination, scene: this.scene, value: this.value,
    });
  }
}

export function updateContinuityFromScene(app: App, project: Project, path: string): void {
  new MarkerModal(app, project, { scene: continuitySceneRef(project.vaultPath, path) }).open();
}

export function queryContinuityFromScene(app: App, project: Project, path: string): void {
  const modal = new Modal(app);
  modal.modalEl.addClass("inkswell-continuity-query");
  modal.modalEl.setAttribute("aria-label", t("continuity.query"));
  renderContinuityQuery(modal.contentEl, app, project, path, { onSceneLink: () => modal.close() });
  modal.open();
}

export function renderContinuityQuery(
  parent: HTMLElement,
  app: App,
  project: Project,
  path: string,
  options: {
    selectedMap?: string;
    onMapChange?: (id: string) => void;
    onSceneLink?: () => void;
    openMap?: (id: string) => void;
    reuseCurrentTab?: boolean;
  }
): void {
  const scenes = manuscript(project);
  const sceneNumber = scenes.findIndex((scene) => scene.path === path) + 1;
  if (!sceneNumber) return;
  const maps = continuityMaps(project.inkswell?.continuity);
  if (!maps.length) {
    parent.createEl("p", { text: t("continuity.none") });
    return;
  }

  const controls = parent.createDiv({ cls: "inkswell-continuity-query__controls" });
  const dropdown = new DropdownComponent(controls);
  dropdown.selectEl.setAttribute("aria-label", t("continuity.map"));
  tagField(dropdown.selectEl, "continuity-query-map");
  for (const [id, label] of mapLabels(maps)) dropdown.addOption(id, label);
  const result = parent.createDiv({ cls: "inkswell-continuity-query__results" });
  const openMap = options.openMap;
  if (openMap) {
    const footer = parent.createDiv({ cls: "inkswell-continuity-query__footer" });
    const button = footer.createEl("button", { type: "button", text: t("companion.continuity.openMap") });
    button.onclick = () => openMap(dropdown.getValue());
  }
  const renderSection = (heading: string, empty: string, points: Point[]) => {
    const section = result.createEl("section");
    section.createEl("h3", { text: points.length ? heading : empty });
    if (!points.length) return;
    const list = section.createEl("ul", { cls: "inkswell-continuity-query__developments" });
    for (const { scene, marker } of points) {
      const row = list.createEl("li");
      if (scene.path) {
        const link = sceneNoteLink(
          row, app, scene.path, marker.development, "inkswell-continuity-query__link", options.reuseCurrentTab
        );
        if (options.onSceneLink) link.addEventListener("click", options.onSceneLink);
      } else {
        row.setText(marker.development);
      }
    }
  };
  const show = (id: string) => {
    result.empty();
    const map = maps.find((entry) => entry.id === id);
    if (!map) return;
    options.onMapChange?.(id);
    const points = continuityHistory(map, scenes).filter(({ marker }) => marker.development.trim());
    renderSection(t("continuity.before"), t("continuity.startOfMap"), points.filter(({ number }) => number < sceneNumber));
    renderSection(t("continuity.after"), t("continuity.endOfMap"), points.filter(({ number }) => number > sceneNumber));
  };
  const initialMap = maps.find(({ id }) => id === options.selectedMap) ?? maps[0];
  dropdown.setValue(initialMap.id).onChange(show);
  show(initialMap.id);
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

let mapListId = 0;

function mapLabels(maps: ContinuityMap[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const map of maps) counts.set(map.name, (counts.get(map.name) ?? 0) + 1);
  const used = new Set(counts.keys());
  return new Map(maps.map(({ id, name }) => {
    if (counts.get(name) === 1) return [id, name];
    let number = 1;
    let label = t("continuity.duplicateMap", { name, number: formatNumber(number) });
    while (used.has(label)) label = t("continuity.duplicateMap", { name, number: formatNumber(++number) });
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
    const maps = continuityMaps(project.inkswell?.continuity);
    const field = parent.createDiv({ cls: "inkswell-inspector__field" });
    field.createDiv({ cls: "inkswell-inspector__label", text: t("nav.tab.continuity") });
    const host = field.createDiv({ cls: "inkswell-inspector__control" });
    const rows = host.createDiv();
    const add = host.createEl("button", { type: "button", cls: "inkswell-inspector__open", text: t("continuity.addMarker") });
    const renderRows = () => {
      rows.empty();
      for (const map of maps) {
        const marker = map.markers.find((entry) => entry.scene === scene.id);
        if (!marker) continue;
        this.renderRow(rows, app, project, maps, scene.id, renderRows, map, marker);
      }
      if (this.draft) this.renderRow(rows, app, project, maps, scene.id, renderRows);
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
    rows: HTMLElement, app: App, project: Project, maps: ContinuityMap[], scene: string, refresh: () => void,
    map?: ContinuityMap, marker?: ContinuityMarker,
  ): void {
    const draft = map ? undefined : this.draft;
    const row = rows.createDiv({ cls: "inkswell-inspector__field inkswell-continuity-scene-row" });
    const header = row.createDiv({ cls: "inkswell-inspector__pair inkswell-continuity-scene-map" });
    const picker = header.createDiv({ cls: "inkswell-continuity-map-picker" });
    const input = picker.createEl("input", {
      type: "text", attr: { "aria-label": t("continuity.map"), placeholder: t("continuity.map") },
    });
    const tag = (el: HTMLElement, field: string) => tagField(el, `scene:continuity:${map?.id ?? ":new"}:${field}`);
    tag(input, "map");
    const list = row.createEl("datalist");
    list.id = `inkswell-continuity-map-${mapListId++}`;
    input.setAttribute("list", list.id);
    const available = maps.filter((item) => item.id !== map?.id &&
      !item.markers.some((entry) => entry.scene === scene));
    const names = mapLabels(maps);
    const options = new Map(available.map((item) => [names.get(item.id) ?? item.name, item]));
    const originalName = map && (names.get(map.id) ?? map.name);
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
        maps.some((item) => item.name.toLowerCase() === name.toLowerCase());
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
        const id = target?.id ?? newListItemId("map");
        const edit: ContinuityEdit = current && map ?
          { kind: "moveMarker", id: map.id, to: id, marker: current, ...(target ? {} : { name }) } :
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
      if (!map) {
        this.draft = undefined;
        refresh();
        return;
      }
      queue(async () => {
        if (current && await save(app, project, { kind: "removeMarker", id: map.id, scene, expected: current })) row.remove();
      });
    };
    const update = (patch: MarkerPatch) => {
      if (!map) return;
      queue(async () => {
        if (!current) return;
        if (await save(app, project, { kind: "patchMarker", id: map.id, scene, patch })) {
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

type MapHistory = { map: ContinuityMap; points: Point[]; color: string; label: string };
type SceneMarker = { history: MapHistory; point: Point };

function renderGraph(
  parent: HTMLElement, app: App, histories: MapHistory[], sceneCount: number,
  markersByScene: Map<number, SceneMarker[]>,
  changeTension: (map: ContinuityMap) => void,
  selectScene: (scene?: number) => void,
  editPoint: (map: ContinuityMap, point: Point) => void,
  markerMenu: (history: MapHistory, point: Point) => Menu,
) {
  const plotted = histories.filter(({ points }) => points.length);
  if (!plotted.length) return;
  const nodes = new Map<number, HTMLButtonElement[]>();
  const scroll = parent.createDiv({ cls: "inkswell-continuity-scroll" });
  const graph = scroll.createDiv({ cls: "inkswell-continuity-graph" });
  const firstScene = Math.min(...markersByScene.keys());
  const positions = [firstScene - 0.5, ...[...markersByScene.keys()].sort((a, b) => a - b)];
  const width = continuityGraphMinWidth(positions.map((number) => ({ number })), sceneCount);
  graph.setCssProps({ "--inkswell-continuity-min-width": `${width}rem` });
  parent.addClass("inkswell-continuity-plot");
  const preview = parent.createDiv({ cls: "popover inkswell-continuity-preview", attr: { "aria-hidden": "true" } });
  preview.hidden = true;
  let active: HTMLElement | undefined;
  const hide = () => {
    if (!active) return;
    active = undefined;
    preview.hidden = true;
    preview.oncontextmenu = null;
    selectScene();
  };
  scroll.onscroll = hide;
  preview.onpointerleave = (event) => {
    if (event.pointerType !== "touch" && event.relatedTarget !== active) hide();
  };

  const makeButton = (history: MapHistory, point?: Point) => {
    const { map, color, label } = history;
    const markers = point ? markersByScene.get(point.number) ?? [] : [];
    const summary = point ? [label, point.scene.title, ...markers.map(({ point }) => point.marker.development)]
      .filter(Boolean).join(". ")
      : [label, t("continuity.begins")].join(". ");
    const button = graph.doc.createElement("button");
    button.type = "button";
    button.addClass("clickable-icon", "inkswell-continuity-point");
    button.setCssProps({ "--inkswell-map-color": color });
    if (point) {
      button.setAttribute("aria-keyshortcuts", "Shift+Enter");
      setIcon(button, "map-pin");
      const buttons = nodes.get(point.number) ?? [];
      buttons.push(button);
      nodes.set(point.number, buttons);
      button.oncontextmenu = (event) => {
        event.preventDefault();
        event.stopPropagation();
        markerMenu(history, point).showAtMouseEvent(event);
      };
    } else {
      button.addClass("inkswell-continuity-start");
      setIcon(button, "map");
      button.setAttribute("aria-haspopup", "menu");
      button.oncontextmenu = (event) => {
        event.preventDefault();
        event.stopPropagation();
        hide();
        const menu = new Menu();
        menu.addItem((item) => item.setTitle(t("continuity.changeTension")).setIcon("sliders-horizontal")
          .onClick(() => changeTension(map)));
        menu.showAtMouseEvent(event);
      };
    }
    // Obsidian turns aria-label into a second tooltip. Use the button's text for its accessible name.
    button.createSpan({ cls: "inkswell-continuity-point__label", text: summary });
    const show = () => {
      active = button;
      preview.oncontextmenu = point ? null : button.oncontextmenu;
      selectScene(point?.number);
      preview.empty();
      if (point) {
        for (const { history, point } of markers) {
          if (!point.marker.development) continue;
          const development = preview.createDiv({ text: point.marker.development });
          if (histories.length > 1) {
            development.addClass("inkswell-continuity-preview__development");
            development.setCssProps({ "--inkswell-map-color": history.color });
          }
        }
        preview.createDiv({ cls: "setting-item-description", text: point.scene.title });
      } else {
        preview.createEl("strong", { text: label });
        preview.createDiv({ text: t("continuity.begins") });
      }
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
      editPoint(map, point);
    };
    button.onclick = () => { if (touch) { button.focus(); show(); } else if (point) openPoint(app, point); };
    return button;
  };
  const chart = mountChart(graph, plotted.map((history) => ({
    id: history.map.id,
    color: history.color,
    data: [{ number: history.points[0].number - 0.5, value: startingTension(history.map) }, ...history.points],
    buttons: [makeButton(history), ...history.points.map((point) => makeButton(history, point))],
  })), sceneCount);
  return {
    unmount: chart.unmount,
    highlight(scene?: number, previous?: number) {
      if (previous !== undefined) nodes.get(previous)?.forEach((button) => button.removeClass("is-highlighted"));
      if (scene !== undefined) nodes.get(scene)?.forEach((button) => button.addClass("is-highlighted"));
      chart.highlight(scene);
    },
  };
}

export class ContinuityPanel {
  private unmountPlot?: () => void;
  private removePickerListener?: () => void;

  disposeRender(): void {
    this.unmountPlot?.();
    this.unmountPlot = undefined;
    this.removePickerListener?.();
    this.removePickerListener = undefined;
  }

  private projectPath?: string;
  private selected = new Set<string>();
  constructor(private app: App, private plugin: InkswellPlugin) {}

  focusMap(projectPath: string, mapId: string): void {
    this.projectPath = projectPath;
    this.selected = new Set([mapId]);
  }

  render(parent: HTMLElement, project: Project | null): void {
    if (this.projectPath !== project?.vaultPath) {
      this.projectPath = project?.vaultPath;
      this.selected.clear();
    }
    if (!project) {
      parent.createEl("p", { text: t("continuity.noProject") });
      return;
    }
    const maps = continuityMaps(project.inkswell?.continuity);
    const toolbar = parent.createDiv({ cls: "inkswell-continuity-toolbar" });
    const controls = toolbar.createDiv({ cls: "inkswell-continuity-map-controls" });
    const add = toolbar.createEl("button", { type: "button", text: t("continuity.new"), cls: "mod-cta" });
    add.onclick = () => new MapModal(this.app, project).open();
    if (!maps.length) {
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    const mapLabelsById = mapLabels(maps);
    const histories = maps.map((map, index) => ({
      map,
      label: mapLabelsById.get(map.id) ?? map.name,
      color: mapColor(map) ?? (index === 0 ? "var(--interactive-accent)" : COLORS[(index - 1) % COLORS.length]),
    }));
    const picker = controls.createEl("details", { cls: "inkswell-continuity-picker" });
    const summary = picker.createEl("summary");
    const options = picker.createDiv({ cls: "inkswell-continuity-picker__options" });
    const actions = controls.createDiv({ cls: "inkswell-continuity-actions" });
    const content = parent.createDiv();
    this.selected = new Set(maps.filter(({ id }) => this.selected.has(id)).map(({ id }) => id));
    if (!this.selected.size) this.selected.add(maps[0].id);
    const checks = new Map<string, HTMLInputElement>();
    const show = () => {
      this.unmountPlot?.();
      this.unmountPlot = undefined;
      content.empty();
      actions.empty();
      const visible = histories.filter(({ map }) => this.selected.has(map.id));
      const single = visible.length === 1 ? visible[0] : undefined;
      summary.empty();
      const caption = single?.label ?? tp("continuity.plottedMapCount", visible.length);
      summary.setAttribute("aria-label", t("continuity.plottedMapsLabel", { maps: caption }));
      const selection = summary.createSpan({ cls: "inkswell-continuity-picker__selection" });
      for (const { label, color } of visible) {
        const item = selection.createSpan({ cls: "inkswell-continuity-marker-title" });
        item.createSpan({ cls: "inkswell-continuity-color", attr: { "aria-hidden": "true" } })
          .setCssProps({ "--inkswell-map-color": color });
        item.createSpan({ text: label });
      }
      if (single) {
        actions.createEl("button", { type: "button", text: t("common.edit") }).onclick =
          () => new MapModal(this.app, project, single.map).open();
        actions.createEl("button", { type: "button", text: t("common.delete") }).onclick =
          () => void this.deleteMap(project, single.map);
      }
      for (const [id, check] of checks) {
        check.checked = this.selected.has(id);
        check.disabled = check.checked && visible.length === 1;
      }
      const scenes = manuscript(project);
      this.renderHistories(content, project, scenes, visible.map((history) =>
        ({ ...history, points: continuityHistory(history.map, scenes) })));
      if (single) this.renderMapActions(content, project, scenes, single.map);
    };
    for (const { map, label, color } of histories) {
      const option = options.createEl("label", { cls: "inkswell-continuity-marker-title" });
      const check = option.createEl("input", { type: "checkbox" });
      checks.set(map.id, check);
      option.createSpan({ cls: "inkswell-continuity-color", attr: { "aria-hidden": "true" } })
        .setCssProps({ "--inkswell-map-color": color });
      option.createSpan({ text: label });
      check.onchange = () => {
        if (check.checked) this.selected.add(map.id);
        else this.selected.delete(map.id);
        show();
      };
    }
    picker.onkeydown = (event) => {
      if (event.key !== "Escape" || !picker.open) return;
      event.stopPropagation();
      picker.open = false;
      summary.focus();
    };
    picker.addEventListener("focusout", (event) => {
      const next = event.relatedTarget;
      if (next && "nodeType" in next && !picker.contains(next as Node)) picker.open = false;
    });
    const dismissOutside = (event: PointerEvent) => {
      if (picker.open && !event.composedPath().includes(picker)) picker.open = false;
    };
    const doc = picker.ownerDocument;
    doc.addEventListener("pointerdown", dismissOutside, true);
    this.removePickerListener = () => doc.removeEventListener("pointerdown", dismissOutside, true);
    show();
  }

  private renderHistories(parent: HTMLElement, project: Project, scenes: ReturnType<typeof manuscript>, histories: MapHistory[]): void {
    const markersByScene = new Map<number, SceneMarker[]>();
    for (const history of histories) {
      for (const point of history.points) {
        const markers = markersByScene.get(point.number) ?? [];
        markers.push({ history, point });
        markersByScene.set(point.number, markers);
      }
    }
    if (!markersByScene.size) return;
    const graph = parent.createDiv();
    const cards = parent.createDiv({ cls: "inkswell-continuity-cards" });
    const rows = new Map<number, HTMLElement>();
    let previous: number | undefined;
    let highlighted: number | undefined;
    const highlight = (scene?: number) => {
      if (scene === highlighted) return;
      if (highlighted !== undefined) rows.get(highlighted)?.removeClass("is-highlighted");
      plot?.highlight(scene, highlighted);
      highlighted = scene;
      if (scene !== undefined) rows.get(scene)?.addClass("is-highlighted");
    };
    const edit = (map: ContinuityMap, point: Point) =>
      new MarkerModal(this.app, project, { map, scene: point.scene.id }).open();
    const menu = (history: MapHistory, point: Point) => this.markerMenu(project, [{ history, point }], edit);
    const plot = renderGraph(graph, this.app, histories, scenes.length, markersByScene,
      (map) => new TensionModal(this.app, project, map).open(), highlight, edit, menu);
    this.unmountPlot = plot?.unmount;
    for (const [number, markers] of [...markersByScene].sort(([a], [b]) => a - b)) {
      const gap = previous === undefined ? 0 : number - previous - 1;
      previous = number;
      if (gap > 0) {
        const connector = cards.createDiv({ cls: "inkswell-continuity-gap" });
        connector.setCssProps({ "--inkswell-continuity-gap-height": `${1.75 + Math.min(gap, 8) * 0.25}rem` });
        connector.createSpan({ text: tp("continuity.gap", gap) });
      }
      const card = cards.createDiv({ cls: "inkswell-continuity-card" });
      const first = markers[0];
      if (histories.length === 1) card.setCssProps({ "--inkswell-map-color": first.history.color });
      rows.set(number, card);
      card.onpointerenter = () => highlight(number);
      card.onpointerleave = () => { if (highlighted === number) highlight(); };
      card.addEventListener("focusout", (event) => {
        if (highlighted === number && !card.contains(event.relatedTarget as Node | null)) highlight();
      });
      card.addEventListener("focusin", () => highlight(number));
      const scene = first.point.scene;
      const title = card.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__header inkswell-continuity-card__title" });
      if (scene.path) sceneNoteLink(title, this.app, scene.path, scene.title, "inkswell-beat__name");
      else title.createSpan({ cls: "inkswell-beat__name", text: scene.title });
      if (markers.length > 1) {
        const actions = title.createDiv({ cls: "inkswell-continuity-actions" });
        attachRowMenu(card, actions, () => this.markerMenu(project, markers, edit));
      }
      for (const { history, point } of markers) {
        const section = card.createDiv({ cls: "inkswell-continuity-card__marker" });
        section.setCssProps({ "--inkswell-map-color": history.color });
        const header = section.createDiv({ cls: "inkswell-beat__header inkswell-continuity-card__header" });
        const name = header.createDiv({ cls: "inkswell-continuity-marker-title" });
        showDirection(name, point.direction);
        name.createSpan({ text: history.label });
        const actions = header.createDiv({ cls: "inkswell-continuity-actions" });
        actions.createEl("button", { type: "button", text: t("continuity.editMarker") }).onclick =
          () => edit(history.map, point);
        attachRowMenu(markers.length === 1 ? card : section, actions, () => menu(history, point));
        if (point.marker.development) section.createDiv({ cls: "inkswell-beat__blurb", text: point.marker.development });
      }
    }
  }

  private renderMapActions(parent: HTMLElement, project: Project, scenes: ReturnType<typeof manuscript>, map: ContinuityMap): void {
    const active = new Set(scenes.map((scene) => scene.id));
    const assigned = new Set(map.markers.map((marker) => marker.scene));
    const available = scenes.flatMap((scene, index) => scene.id && !assigned.has(scene.id) ?
      [{ id: scene.id, name: sceneLabel(index + 1, scene.title) }] : []);
    const cut = map.markers.filter((marker) => !active.has(marker.scene));
    if (cut.length) parent.createEl("h3", { text: t("continuity.cut") });
    for (const marker of cut) {
      const details = new Setting(parent).setName(sceneTitle(marker.cutFrom ?? marker.scene))
        .addButton((button) => button.setButtonText(t("continuity.reattach"))
          .setDisabled(!scenes.some((scene) => scene.id))
          .onClick(() => new MarkerModal(this.app, project, { map, source: marker }).open()))
        .addButton((button) => button.setButtonText(t("common.remove"))
          .onClick(() => void removeMarker(this.app, project, map, marker, sceneTitle(marker.cutFrom ?? marker.scene))));
      renderMarkerSummary(details.descEl, marker);
    }
    const assignment = parent.createDiv({ cls: "inkswell-continuity-assignment" });
    const assign = assignment.createEl("button", { type: "button", cls: "mod-cta", text: t("continuity.assignScene") });
    assign.disabled = !available.length;
    assign.onclick = () => new ContinuityPicker(this.app, t("continuity.pickScene"), available, (id) => {
      if (this.projectPath === project.vaultPath && this.selected.size === 1 && this.selected.has(map.id)) {
        new MarkerModal(this.app, project, { scene: id, map }).open();
      }
    }).open();
  }

  private markerMenu(project: Project, markers: SceneMarker[], edit: (map: ContinuityMap, point: Point) => void): Menu {
    const menu = new Menu();
    const { scene } = markers[0].point;
    const file = scene.path && this.app.vault.getAbstractFileByPath(scene.path);
    if (file instanceof TFile) {
      if (project.draft.format === "scenes" && file.path !== project.vaultPath) {
        addSceneMenuItems(menu, this.app, project, scene.title, file, { includeOpen: true, plugin: this.plugin });
      } else {
        menu.addItem((i) => i.setTitle(t("common.openInNewTab")).setIcon("file-text").onClick(() => openScene(this.app, file)));
      }
      menu.addSeparator();
    }
    for (const { history, point } of markers) {
      const { map, label } = history;
      const editLabel = markers.length === 1 ? t("continuity.editMarker") : t("continuity.editMapMarker", { map: label });
      const removeLabel = markers.length === 1 ? t("continuity.removeMarker") : t("continuity.removeMapMarker", { map: label });
      menu.addItem((i) => i.setTitle(editLabel).setIcon("pencil").onClick(() => edit(map, point)));
      menu.addItem((i) => i.setTitle(removeLabel).setIcon("unlink").onClick(() =>
        void removeMarker(this.app, project, map, point.marker, scene.title)));
    }
    return menu;
  }

  private async deleteMap(project: Project, map: ContinuityMap): Promise<void> {
    const confirmed = await confirmDelete(this.app, tp("continuity.delete", map.markers.length, { name: map.name }));
    if (confirmed) {
      await save(this.app, project, { kind: "delete", id: map.id, expectedCount: map.markers.length });
    }
  }
}
