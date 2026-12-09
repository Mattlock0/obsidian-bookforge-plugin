import { WorkspaceLeaf } from "obsidian";
import type InkswellPlugin from "../../main";
import { Project } from "../projects/types";
import { SceneInspector } from "../scenes/scene-inspector";
import { CompanionView } from "./companion-view";

export class SceneInfoCompanionView extends CompanionView {
  private inspector: SceneInspector;

  constructor(leaf: WorkspaceLeaf, plugin: InkswellPlugin) {
    super(leaf, plugin);
    this.inspector = new SceneInspector(this.app, plugin, plugin.store);
  }

  protected companionId(): "scene-info" {
    return "scene-info";
  }

  protected openInInkswell(): void {
    void this.plugin.openInkswell("plan", (view) => view.setMode("plan", "structure"));
  }

  protected renderBody(body: HTMLElement, project: Project): void {
    this.inspector.render(body, this.sceneFile(project), project);
  }
}
