/** Shared context and collapsible sections for companion references. */

import type { App } from "obsidian";
import type InkswellPlugin from "../../main";

export interface ReferenceHost {
  app: App;
  plugin: InkswellPlugin;
  /** Draw this body again soon. The host coalesces calls and keeps scroll and
   *  a focused field across the redraw. */
  requestRender(): void;
  /** Open a scene the way this host does (Write, or a regular tab). */
}

/** Collapsible sections whose open/closed state outlives a redraw. */
export class Sections {
  private open = new Map<string, boolean>();

  /** Returns the `<details>` element, for callers that react to its toggle. */
  section(
    parent: HTMLElement,
    key: string,
    title: string,
    build: (host: HTMLElement) => void,
    defaultOpen = true
  ): HTMLDetailsElement {
    const details = parent.createEl("details", { cls: "inkswell-companion__section" });
    details.open = this.open.get(key) ?? defaultOpen;
    details.createEl("summary", { text: title });
    details.addEventListener("toggle", () => this.open.set(key, details.open));
    build(details.createDiv({ cls: "inkswell-companion__sectionbody" }));
    return details;
  }
}

/** A muted one-line "nothing here" message. */
export function renderReferenceEmpty(parent: HTMLElement, text: string): void {
  parent.createDiv({ cls: "inkswell-companion__empty", text });
}
