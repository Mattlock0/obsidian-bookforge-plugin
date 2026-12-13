import { renderContinuityQuery } from "../continuity/ui";
import { t } from "../i18n";
import type { Project } from "../projects/types";
import { CompanionView } from "./companion-view";

export class ContinuityCompanionView extends CompanionView {
  private projectPath?: string;
  private selectedMap?: string;

  protected companionId(): "continuity" {
    return "continuity";
  }

  protected renderBody(body: HTMLElement, project: Project): void {
    const path = this.plugin.currentScene.get();
    if (!path) {
      this.empty(body, t("companion.continuity.noScene"));
      return;
    }
    if (this.projectPath !== project.vaultPath) {
      this.projectPath = project.vaultPath;
      this.selectedMap = undefined;
    }

    renderContinuityQuery(body, this.app, project, path, {
      selectedMap: this.selectedMap,
      reuseCurrentTab: true,
      onMapChange: (id) => { this.selectedMap = id; },
      openMap: (id) => {
        void this.plugin.openInkswell("plan", (view) => view.openContinuityMap(project.vaultPath, id), "continuity");
      },
    });
  }
}
