import { WorkspaceLeaf } from "obsidian";
import type InkswellPlugin from "../../main";
import { markerSet } from "../lib/placeholders";
import { Project } from "../projects/types";
import { RevisionSidebar } from "../revisions/revision-sidebar";
import { CompanionView } from "./companion-view";
import { CompanionId } from "./registry";

export class TodosCompanionView extends CompanionView {
  private panel: RevisionSidebar;

  constructor(leaf: WorkspaceLeaf, plugin: InkswellPlugin) {
    super(leaf, plugin);
    this.panel = new RevisionSidebar(
      this.app,
      (path, highlight) => plugin.openManuscriptScene(path, highlight),
      () => markerSet(plugin.settings.listOverrides.markers)
    );
  }

  async onOpen(): Promise<void> {
    await super.onOpen();
    // Markers live in the prose: refresh after the current scene is saved.
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file.path === this.plugin.currentScene.get()) this.requestRender();
      })
    );
  }

  protected companionId(): CompanionId {
    return "todos";
  }

  protected openInInkswell(): void {
    void this.plugin.openTodos();
  }

  protected renderBody(body: HTMLElement, project: Project): void {
    this.panel.render(body.createDiv({ cls: "inkswell-companion__todos" }), this.sceneFile(project), project);
  }
}
