import { App, Notice, Setting } from "obsidian";
import { t } from "../i18n";
import { FormModal } from "../lib/form-modal";

export class NewCodexEntryModal extends FormModal {
  protected cta = null;
  private input!: HTMLInputElement;

  constructor(app: App, private title: string, private createEntry: (name: string) => Promise<boolean>) {
    super(app);
  }

  protected renderForm(contentEl: HTMLElement): void {
    contentEl.createEl("h3", { text: this.title });
    this.input = contentEl.createEl("input", { type: "text", cls: "inkswell-prompt__input" });
    this.input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat && !event.isComposing) void this.trySubmit(() => this.submit(true));
    });

    new Setting(contentEl)
      .addButton((button) => {
        button.setButtonText(t("codex.new.create")).setCta().onClick(() => void this.trySubmit());
        button.buttonEl.setAttribute("aria-keyshortcuts", "Enter");
      })
      .addButton((button) => {
        button.setButtonText(t("codex.new.createAnother")).onClick(() => void this.trySubmit(() => this.submit(true)));
        button.buttonEl.setAttribute("aria-keyshortcuts", "Control+Enter");
      })
      .addButton((button) => button.setButtonText(t("common.cancel")).onClick(() => this.close()));
  }

  protected async submit(keepOpen = false): Promise<boolean> {
    const name = this.input.value.trim();
    if (!name) {
      new Notice(t("codex.nameRequired"));
      this.input.focus();
      return false;
    }
    const created = await this.createEntry(name);
    if (!this.input.isConnected) return false;
    if (created && !keepOpen) return true;
    if (created) this.input.value = "";
    this.input.focus();
    this.input.select();
    return false;
  }
}
