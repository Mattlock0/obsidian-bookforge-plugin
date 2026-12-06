/**
 * Plan companion with project Next up and context for the current scene.
 */

import { TFile, WorkspaceLeaf } from "obsidian";
import type InkswellPlugin from "../../main";
import { updateNextUp } from "../projects/index-writer";
import { tryFileOp } from "../lib/notify";
import { tagField } from "../lib/focus-preserve";
import { t } from "../i18n";
import { Project } from "../projects/types";
import { CompanionView } from "./companion-view";
import { PlanDigest } from "./plan-digest";
import { CompanionId } from "./registry";

export class PlanCompanionView extends CompanionView {
  private digest = new PlanDigest(this.referenceHost());

  constructor(leaf: WorkspaceLeaf, plugin: InkswellPlugin) {
    super(leaf, plugin);
  }

  async onOpen(): Promise<void> {
    await super.onOpen();
    // The planning note is a normal note: re-render when it's saved.
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        const project = this.project();
        if (project && this.digest.showsNote(project, file.path)) this.requestRender();
      })
    );
  }

  async onClose(): Promise<void> {
    this.digest.dispose();
    await super.onClose();
  }

  protected companionId(): CompanionId {
    return "plan";
  }

  protected openInInkswell(): void {
    void this.plugin.openInkswell("plan");
  }

  protected renderBody(body: HTMLElement, project: Project): void {
    const label = body.createEl("label", { cls: "inkswell-companion__nextup" });
    label.createSpan({ text: t("write.nextUp.label") });
    const input = label.createEl("input", { type: "text" });
    tagField(input, "plan:next-up");
    input.value = project.inkswell?.nextUp ?? this.plugin.tracker.getNextUp();
    input.placeholder = t("write.nextUp.placeholder");
    input.onchange = () => {
      const index = this.app.vault.getAbstractFileByPath(project.vaultPath);
      if (!(index instanceof TFile)) return;
      const text = input.value;
      void tryFileOp(async () => {
        await updateNextUp(this.app, index, text);
        if (this.plugin.tracker.getNextUp()) this.plugin.tracker.setNextUp("");
      }, t("write.nextUp.saveFailed"));
    };
    const digest = body.createDiv();
    this.digest.render(digest, project, this.sceneFile(project));
  }
}
