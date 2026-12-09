// @vitest-environment happy-dom
/**
 * `attachOpenInTab` (#53): Ctrl/Cmd-click and middle-click open the scene in a
 * regular tab INSTEAD of the row's own click; a plain click is untouched.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { attachOpenInTab } from "../src/lib/row-menu";
import { sceneNoteLink } from "../src/scenes/scene-actions";
import { FakeApp } from "./fakes/fake-app";

function row(): { el: HTMLElement; own: ReturnType<typeof vi.fn>; open: ReturnType<typeof vi.fn> } {
  const el = document.createElement("div");
  const child = document.createElement("span");
  el.appendChild(child);
  document.body.appendChild(el);
  const own = vi.fn();
  el.onclick = own;
  const open = vi.fn();
  attachOpenInTab(el, open);
  return { el, own, open };
}

describe("attachOpenInTab", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("mod-click opens and blocks the row's own click", () => {
    const { el, own, open } = row();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(own).not.toHaveBeenCalled();
  });

  it("blocks the row's click when the mod-click lands on a child", () => {
    const { el, own, open } = row();
    el.querySelector("span")!.dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(own).not.toHaveBeenCalled();
  });

  it("leaves a plain click alone", () => {
    const { el, own, open } = row();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(open).not.toHaveBeenCalled();
    expect(own).toHaveBeenCalledTimes(1);
  });

  it("middle-click (auxclick, button 1) opens", () => {
    const { el, open } = row();
    el.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(open).toHaveBeenCalledTimes(1);
    el.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 2 }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("adds the hint to an existing label on desktop", () => {
    const el = document.createElement("div");
    el.setAttribute("aria-label", "Open scene");
    attachOpenInTab(el, () => {});
    expect(el.getAttribute("aria-label")).toBe("Open scene · Ctrl/Cmd-click to open in a new tab");
  });
});

describe("Plan sidebar scene links", () => {
  function sceneLink() {
    const path = "Book/Opening.md";
    const app = new FakeApp({ [path]: "Opening prose." });
    const openFile = vi.fn();
    const openLinkText = vi.fn();
    const getLeaf = vi.fn(() => ({ openFile }));
    Object.assign(app.workspace, { getLeaf, getMostRecentLeaf: () => ({ openFile }), openLinkText });
    const anchor = document.createElement("a");
    const host = Object.assign(document.createElement("div"), { createEl: () => anchor });
    sceneNoteLink(host, app.asApp(), path, "Opening", "scene", true);
    return { anchor, app, path, getLeaf, openFile, openLinkText };
  }

  it("lets Obsidian select a reusable tab on plain click", () => {
    const { anchor, app, path, getLeaf, openFile, openLinkText } = sceneLink();
    anchor.dispatchEvent(new MouseEvent("click", { cancelable: true }));
    expect(getLeaf).toHaveBeenCalledTimes(1);
    expect(getLeaf).toHaveBeenCalledWith(false);
    expect(openFile).toHaveBeenCalledWith(app.file(path), { active: true });
    expect(openLinkText).not.toHaveBeenCalled();
  });

  it.each([
    ["click", { ctrlKey: true }],
    ["click", { metaKey: true }],
    ["auxclick", { button: 1 }],
  ] as const)("opens a new tab for %s with modifier or middle button", (type, options) => {
    const { anchor, path, getLeaf, openFile, openLinkText } = sceneLink();
    anchor.dispatchEvent(new MouseEvent(type, { ...options, cancelable: true }));
    expect(openLinkText).toHaveBeenCalledWith(path, "", "tab");
    expect(getLeaf).not.toHaveBeenCalled();
    expect(openFile).not.toHaveBeenCalled();
  });
});
