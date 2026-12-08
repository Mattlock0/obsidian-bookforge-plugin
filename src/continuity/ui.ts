import { App, Modal, Notice, Setting, TFile } from "obsidian";
import { formatNumber, t, tp } from "../i18n";
import { FormModal } from "../lib/form-modal";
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

class MarkerModal extends FormModal {
  protected cta = null;
  private stream?: ContinuityStream;
  private scene: string;
  private description = "";
  private number = "";
  private direction: Direction = "stable";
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
    const marker = destination ?? source?.marker;
    this.description = [destination?.description, source?.marker.description].filter(Boolean).join("\n\n");
    this.number = marker?.type === "numeric" ? String(marker.value) : "";
    this.direction = marker?.type === "text" ? marker.direction : "stable";
    if (stream.type === "numeric") {
      textField(parent, t("continuity.value"), this.number, (value) => { this.number = value; }, true);
    } else {
      const options = (["rising", "falling", "stable"] as const).map((id) => ({ id, name: t(directions[id]) }));
      select(parent, t("continuity.direction"), options, this.direction, (value) => {
        this.direction = value === "rising" || value === "falling" ? value : "stable";
      });
    }
    const label = t(stream.type === "text" ? "continuity.description" : "continuity.notes");
    new Setting(parent).setName(label).addTextArea((input) => {
      input.setValue(this.description).onChange((value) => { this.description = value; });
      input.inputEl.setAttribute("aria-label", label);
    });
    const buttons = new Setting(parent)
      .addButton((button) => button.setButtonText(t(source && destination ? "continuity.combine" : "common.save"))
        .setCta().onClick(() => void this.trySubmit()))
      .addButton((button) => button.setButtonText(t("common.cancel")).onClick(() => this.close()));
    if (destination && !source) {
      buttons.addButton((button) => button.setButtonText(t("continuity.removeMarker")).onClick(() => {
        void this.trySubmit(() => save(this.app, this.project, { kind: "removeMarker", id: stream.id, scene: this.scene }));
      }));
    }
  }

  private renderOriginal(parent: HTMLElement, label: string, stream: ContinuityStream, marker: ContinuityMarker): void {
    new Setting(parent).setName(label).setDesc(markerSummary(stream, marker));
  }

  protected async submit(): Promise<boolean> {
    const stream = this.stream;
    if (!stream || !this.scene) return false;
    const description = this.description.trim();
    const number = this.number.trim();
    const value = Number(number);
    if (stream.type === "text" ? !description : !number || !Number.isFinite(value)) {
      new Notice(t("continuity.invalidMarker"));
      return false;
    }
    const marker: MarkerValue = stream.type === "text" ? { type: "text", description, direction: this.direction } :
      { type: "numeric", value, ...(description ? { description } : {}) };
    const source = this.source;
    return save(this.app, this.project, source ?
      { kind: "reattach", id: stream.id, from: source.marker, to: this.destination, scene: this.scene, value: marker } :
      { kind: "saveMarker", id: stream.id, scene: this.scene, value: marker });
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

function renderGraph(parent: HTMLElement, app: App, stream: ContinuityStream, points: Point[], sceneCount: number): void {
  if (!points.length) {
    parent.createEl("p", { text: t("continuity.emptyGraph") });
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
  axis.createSpan({ text: t("continuity.axis") });
  axis.createSpan({ text: t("continuity.range", { first: formatNumber(1), last: formatNumber(sceneCount) }) });
  const details = parent.createDiv({ cls: "inkswell-continuity-details", attr: { "aria-live": "polite" } });

  points.forEach((point, index) => {
    const label = sceneLabel(point.number, point.scene.title);
    const summary = markerSummary(stream, point.marker, point.direction);
    const button = graph.createEl("button", {
      cls: "inkswell-continuity-point", type: "button",
      attr: { "aria-label": `${label}. ${summary}` },
    });
    button.setCssProps({ left: `${positions[index].x}%`, top: `${positions[index].y}%` });
    const open = () => {
      const file = point.scene.path && app.vault.getAbstractFileByPath(point.scene.path);
      if (file instanceof TFile) openScene(app, file);
    };
    const show = (touch = isMobileApp()) => {
      details.empty();
      details.createEl("strong", { text: label });
      details.createEl("span", { text: summary });
      if (touch) {
        details.createEl("button", { type: "button", text: t("continuity.openScene") }).onclick = open;
      }
    };
    let touch = isMobileApp();
    button.onpointerdown = (event) => { touch = isMobileApp() || event.pointerType === "touch"; };
    button.onpointerenter = () => show();
    button.onfocus = () => show(touch);
    button.onclick = () => { if (touch) show(true); else open(); };
  });
}

export class ContinuityPanel {
  private selected?: string;

  constructor(private app: App) {}

  render(parent: HTMLElement, project: Project | null): void {
    if (!project) {
      parent.createEl("p", { text: t("continuity.noProject") });
      return;
    }
    const streams = continuityStreams(project.inkswell?.continuity);
    new Setting(parent).addButton((button) => button.setButtonText(t("continuity.new"))
      .setCta().onClick(() => new StreamModal(this.app, project).open()));
    if (!streams.length) {
      parent.createEl("p", { text: t("continuity.none") });
      return;
    }
    const content = parent.createDiv();
    const show = (id: string) => {
      this.selected = id;
      content.empty();
      const stream = streams.find((entry) => entry.id === id);
      if (!stream) return;
      this.renderStream(content, project, stream);
    };
    const current = streams.find((entry) => entry.id === this.selected) ?? streams[0];
    select(parent, t("continuity.stream"), streams, current.id, show);
    parent.appendChild(content);
    show(current.id);
  }

  private renderStream(parent: HTMLElement, project: Project, stream: ContinuityStream): void {
    const scenes = manuscript(project);
    const active = new Set(scenes.map((scene) => scene.id));
    new Setting(parent).setName(stream.name)
      .addButton((button) => button.setButtonText(t("common.edit"))
        .onClick(() => new StreamModal(this.app, project, stream).open()))
      .addButton((button) => button.setButtonText(t("common.delete"))
        .onClick(() => void this.deleteStream(project, stream)));
    renderGraph(parent, this.app, stream, continuityHistory(stream, scenes), scenes.length);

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
