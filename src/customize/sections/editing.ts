import { Notice, Setting } from "obsidian";
import { t } from "../../i18n";
import {
  categories, color, defaultFillers, EditingOptions, limits, paint, Paint, prose,
} from "../../revisions/scene-analysis";
import type { CustomizeSection } from "../section";

export const editingSection: CustomizeSection = {
  id: "editing",
  describe: () => t("editing.custom"),
  render(host, ctx) {
    const service = ctx.plugin.sceneEditing;
    const options = service.options;
    const save = (change: (o: EditingOptions) => void) => {
      void service.configure(change).then(() => ctx.rerender());
    };
    for (const key of [...categories, "short", "normal", "long", "veryLong"] as const) {
      if (key === "noun" || key === "filler" || key === "short") {
        new Setting(host).setHeading().setName(t(key === "noun" ? "editing.syntax" :
          key === "filler" ? "editing.prose" : "editing.thresholds"));
      }
      const label = t(`editing.${key}`);
      const setting = new Setting(host).setName(label);
      if (key !== "rhythm") {
        const input = setting.controlEl.createEl("input", { type: "color" });
        input.setAttribute("aria-label", label);
        input.value = color(key, options);
        input.onchange = () => save(o => { o.colors = { ...o.colors, [key]: input.value }; });
      }
      const category = prose.find(k => k === key);
      if (category) setting.addDropdown(drop => {
        for (const style of ["underline", "background", "text"] as const) drop.addOption(style, t(`editing.${style}`));
        drop.selectEl.setAttribute("aria-label", t("editing.style", { name: label }));
        drop.setValue(paint(category, options)).onChange(value => save(o => {
          o.styles = { ...o.styles, [category]: value as Paint };
        }));
      });
    }
    const setting = new Setting(host).setName(t("editing.thresholds")).setDesc(t("editing.thresholdsDesc"));
    const values = limits(options);
    for (const [i, key] of (["short", "long", "veryLong"] as const).entries()) {
      const input = setting.controlEl.createEl("input", { type: "number", cls: "inkswell-edit-limit" });
      input.setAttribute("aria-label", t(`editing.${key}`));
      input.min = "1";
      input.value = String(values[i]);
      input.onchange = () => {
        const next: [number, number, number] = [...values];
        next[i] = input.valueAsNumber;
        if (!next.every(Number.isInteger) || next[0] < 1 || next[0] >= next[1] || next[1] >= next[2]) {
          input.value = String(values[i]);
          new Notice(t("editing.badLimits"));
          return;
        }
        save(o => { o.thresholds = next; });
      };
    }
    new Setting(host).setName(t("editing.filler")).setDesc(t("editing.list"));
    const list = host.createEl("textarea", { cls: "inkswell-edit-fillers" });
    list.setAttribute("aria-label", t("editing.filler"));
    list.value = (options.fillers ?? defaultFillers).join("\n");
    list.onchange = () => save(o => {
      o.fillers = [...new Set(list.value.split("\n").map(v => v.trim()).filter(Boolean))];
    });
    new Setting(host).addButton(b => b.setButtonText(t("editing.reset")).onClick(() => save(o => {
      delete o.colors;
      delete o.styles;
      delete o.thresholds;
      delete o.fillers;
    })));
  }
};
