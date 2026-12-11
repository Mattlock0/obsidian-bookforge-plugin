import { describe, expect, it } from "vitest";
import { continuityGraphMinWidth, continuityHistory } from "../src/continuity/model";
import type { ContinuityEdit, ContinuityStream, MarkerValue } from "../src/continuity/model";
import { createDraft } from "../src/projects/draft-actions";
import { relinkSceneInIndex, removeSceneFromIndex, renameSceneInIndex, updateContinuity, updateDraftFields, updateScenes } from "../src/projects/index-writer";
import type { InkswellProjectData, Project } from "../src/projects/types";
import { FakeApp } from "./fakes/fake-app";

describe("continuity history", () => {
  const scenes = [
    { id: "flashback", title: "Flashback" },
    { id: "gap", title: "Interlude" },
    { id: "discovery", title: "Discovery" },
    { id: "later", title: "Later" },
  ];

  it("uses reading order, preserves gaps, and includes the cutoff", () => {
    expect(continuityHistory({
      id: "clue", name: "The clue",
      markers: [
        { scene: "discovery", description: "Found", direction: "rising" },
        { scene: "later", description: "Lost", direction: "falling" },
        { scene: "flashback", description: "Hidden", direction: "falling" },
        { scene: "cut", description: "Cut", direction: "stable" },
      ],
    }, scenes, 3).map(({ number, value, direction }) => [number, value, direction])).toEqual([
      [1, 0, "falling"], [3, 1, "rising"],
    ]);
  });

  it("scales the chart to separate close points while keeping gaps proportional", () => {
    expect(continuityGraphMinWidth([{ number: 40 }], 101)).toBe(0);
    expect(continuityGraphMinWidth([{ number: 1 }, { number: 101 }], 101)).toBe(3.25);
    expect(continuityGraphMinWidth([{ number: 1 }, { number: 3 }, { number: 101 }], 101)).toBe(162.5);
  });

  it("plots blank markers and recalculates levels when scenes move", () => {
    const stream: ContinuityStream = {
      id: "clue", name: "Clue", markers: [
        { scene: "gap", direction: "rising", description: "" },
        { scene: "discovery", direction: "falling", description: "Lost" },
      ],
    };
    expect(continuityHistory(stream, scenes, 1)).toEqual([]);
    expect(continuityHistory(stream, scenes).map(({ value }) => value)).toEqual([0, -1]);
    expect(continuityHistory(stream, [scenes[2], scenes[1]]).map(({ value }) => value)).toEqual([0, 1]);
  });
});

const root = "Books/The Map";
const indexPath = `${root}/The Map.md`;
const alphaPath = `${root}/Scenes/Alpha.md`;
const betaPath = `${root}/Scenes/Beta.md`;
const alpha = "Scenes/Alpha.md";
const beta = "Scenes/Beta.md";
const sceneText = "---\nrevArc: [{character: Hero, internal: Curious}]\n---\nKeep this prose.\n";
const original: MarkerValue = { description: "The map is gone.", direction: "falling" };
const later: MarkerValue = { description: "They find a copy.", direction: "rising" };
const merged: MarkerValue = { description: "The original is gone; they find a copy.", direction: "rising" };

function fixture() {
  const app = new FakeApp({
    [indexPath]: `---
longform:
  format: scenes
  title: The Map
  sceneFolder: Scenes
  scenes:
    - Alpha
    - Beta
inkswell:
  arcTracked:
    - "[[Hero]]"
---
# The Map
`,
    [alphaPath]: sceneText,
    [betaPath]: sceneText,
  });
  const file = app.file(indexPath);
  const edit = (operation: ContinuityEdit) => updateContinuity(app.asApp(), file, operation);
  const read = (path = indexPath) => app.metadataCache.getFileCache(app.file(path))?.frontmatter?.["inkswell"] as InkswellProjectData;
  const addStream = () => edit({ kind: "create", id: "map", name: "The map" });
  const mark = (scene: string, value: MarkerValue, id = "map") => edit({ kind: "saveMarker", id, scene, value });
  const history = () => read().continuity?.[0];
  return { app, file, edit, read, addStream, mark, history };
}

describe("persisted continuity streams", () => {
  it("creates a stream with a blank marker and moves it without overwriting another marker", async () => {
    const { edit, addStream, mark, read } = fixture();
    const marker = { scene: alpha, description: "", direction: "stable" } as const;
    await addStream();
    expect(await edit({ kind: "create", id: "clock", name: "Clock", marker })).toBe(true);
    expect(read().continuity?.[1].markers).toEqual([marker]);
    await mark(alpha, original);
    const move = { kind: "moveMarker", id: "clock", to: "map", marker } as const;
    expect(await edit(move)).toBe(false);
    await edit({ kind: "removeMarker", id: "map", scene: alpha });
    expect(await edit(move)).toBe(true);
    expect(read().continuity?.map((stream) => stream.markers)).toEqual([[marker], []]);
    expect(await edit({ kind: "moveMarker", id: "map", to: "new", name: "New clue", marker })).toBe(true);
    expect(read().continuity?.map((stream) => stream.markers)).toEqual([[], [], [marker]]);
  });

  it("keeps independent autosaves from two open marker rows", async () => {
    const { edit, addStream, mark, history } = fixture();
    await addStream();
    await mark(alpha, original);
    const description = { description: "" } as const;
    const direction = { direction: "stable" } as const;
    expect(await edit({ kind: "patchMarker", id: "map", scene: alpha, patch: description })).toBe(true);
    expect(await edit({ kind: "patchMarker", id: "map", scene: alpha, patch: direction })).toBe(true);
    expect(history()?.markers).toEqual([{ scene: alpha, ...description, ...direction }]);
  });

  it("keeps a marker saved from another surface while an assignment is open", async () => {
    const { edit, addStream, mark, history } = fixture();
    await addStream();
    await mark(alpha, original);
    expect(await edit({ kind: "saveMarker", id: "map", scene: alpha, value: later, expected: null })).toBe(false);
    expect(history()?.markers).toEqual([{ scene: alpha, ...original }]);
  });

  it("keeps independent marker writes and a rename from the same draft", async () => {
    const { app, addStream, edit, mark, read } = fixture();
    await addStream();
    await edit({ kind: "create", id: "cash", name: "Cash" });
    await Promise.all([
      mark(alpha, original),
      mark(beta, later),
      mark(alpha, merged, "cash"),
      edit({ kind: "edit", id: "cash", name: "  Balance  " }),
    ]);
    expect(read().continuity).toEqual([
      { id: "map", name: "The map", markers: [{ scene: alpha, ...original }, { scene: beta, ...later }] },
      { id: "cash", name: "Balance", markers: [{ scene: alpha, ...merged }] },
    ]);
    expect(read().arcTracked).toEqual(["[[Hero]]"]);
    expect(app.vault.raw(alphaPath)).toBe(sceneText);
  });

  it("remaps a renamed scene and restores markers only at the original path", async () => {
    const { app, file, addStream, mark, history } = fixture();
    const vault = app.asApp();
    await addStream();
    await mark(alpha, original);
    const renamedPath = `${root}/Scenes/Opening.md`;
    await app.vault.rename(app.file(alphaPath) as never, renamedPath);
    await renameSceneInIndex(vault, file, "Alpha", "Opening");
    const stream = history()!;
    expect(stream.markers).toEqual([{ scene: "Scenes/Opening.md", ...original }]);
    await removeSceneFromIndex(vault, file, "Opening");
    expect(history()?.markers).toEqual(stream.markers);
    expect(continuityHistory(stream, [{ id: beta, title: "Beta" }])).toEqual([]);
    expect(continuityHistory(stream, [{ id: "Replacement/Opening.md", title: "Opening" }])).toEqual([]);
    await updateScenes(vault, file, (scenes) => [...scenes, { title: "Opening", indent: 0 }]);
    expect(continuityHistory(history()!, [
      { id: beta, title: "Beta" }, { id: "Scenes/Opening.md", title: "Opening" },
    ])[0]?.number).toBe(2);
    expect(app.vault.raw(renamedPath)).toBe(sceneText);
  });

  it("combines both markers transactionally and rejects a stale confirmation", async () => {
    const { app, file, addStream, mark, history, edit } = fixture();
    await addStream();
    await mark(alpha, original);
    await mark(beta, later);
    await removeSceneFromIndex(app.asApp(), file, "Alpha");
    const [from, to] = history()!.markers;
    const operation = { kind: "reattach", id: "map", from, to, scene: beta, value: merged } as const;
    await mark(beta, merged);
    expect(await edit(operation)).toBe(false);
    expect(history()?.markers).toEqual([{ scene: alpha, ...original }, { scene: beta, ...merged }]);
    expect(await edit({ ...operation, to: { scene: beta, ...merged } })).toBe(true);
    expect(history()?.markers).toEqual([{ scene: beta, ...merged }]);
  });

  it("leaves the missing file's marker cut when relinking to a replacement file", async () => {
    const { app, file, addStream, mark, history, edit } = fixture();
    await addStream();
    await mark(alpha, original);
    await mark(beta, later);
    await removeSceneFromIndex(app.asApp(), file, "Beta");
    await app.vault.delete(app.file(alphaPath) as never);
    await relinkSceneInIndex(app.asApp(), file, "Alpha", "Beta");
    expect(history()?.markers).toEqual([{ scene: alpha, ...original }, { scene: beta, ...later }]);
    expect(await mark(alpha, merged)).toBe(false);
    const [from, to] = history()!.markers;
    expect(await edit({ kind: "reattach", id: "map", from, to, scene: beta, value: merged })).toBe(true);
    expect(history()?.markers).toEqual([{ scene: beta, ...merged }]);
  });

  it("counts a cut marker in stream deletion and removes only the requested marker", async () => {
    const { app, file, addStream, mark, history, edit } = fixture();
    await addStream();
    await mark(alpha, original);
    await mark(beta, later);
    await removeSceneFromIndex(app.asApp(), file, "Alpha");
    expect(await edit({ kind: "delete", id: "map", expectedCount: 1 })).toBe(false);
    expect(await edit({ kind: "removeMarker", id: "map", scene: beta })).toBe(true);
    expect(history()?.markers).toEqual([{ scene: alpha, ...original }]);
    expect(await edit({ kind: "delete", id: "map", expectedCount: 1 })).toBe(true);
    expect(history()).toBeUndefined();
  });

  it("carries independent copies of active and cut history into a new draft", async () => {
    const { app, file, addStream, mark, read, history } = fixture();
    const sourceAlpha = "Chapters/Alpha.md";
    const sourceBeta = "Chapters/Beta.md";
    await app.vault.rename(app.file(alphaPath) as never, `${root}/${sourceAlpha}`);
    await app.vault.rename(app.file(betaPath) as never, `${root}/${sourceBeta}`);
    await updateDraftFields(app.asApp(), file, (draft) =>
      draft.format === "scenes" ? { ...draft, sceneFolder: "Chapters" } : draft
    );
    await addStream();
    await mark(sourceAlpha, original);
    await mark(sourceBeta, later);
    await removeSceneFromIndex(app.asApp(), file, "Alpha");
    const project: Project = {
      vaultPath: indexPath,
      draft: {
        format: "scenes", title: "The Map", draftTitle: null, titleInFrontmatter: true, workflow: null,
        sceneFolder: "Chapters", scenes: [{ title: "Beta", indent: 0 }], ignoredFiles: [], sceneTemplate: null,
      },
      scenes: [{ title: "Beta", indent: 0, path: `${root}/${sourceBeta}` }],
      unknownFiles: ["Alpha"],
      inkswell: read(),
    };
    const copy = await createDraft(app.asApp(), project, project, "Second", "First");
    expect(copy).not.toBeNull();
    expect(read(copy!.path).continuity?.[0].markers).toEqual([
      { scene: sourceAlpha, ...original }, { scene: beta, ...later },
    ]);
    expect(read(copy!.path).arcTracked).toEqual(["[[Hero]]"]);
    expect(await updateContinuity(app.asApp(), copy!, { kind: "saveMarker", id: "map", scene: beta, value: merged })).toBe(true);
    expect(read(copy!.path).continuity?.[0].markers.find((marker) => marker.scene === beta)).toEqual({ scene: beta, ...merged });
    expect(history()?.markers.find((marker) => marker.scene === sourceBeta)).toEqual({ scene: sourceBeta, ...later });
    expect(app.vault.raw(`${root}/Drafts/Second/Scenes/Beta.md`)).toBe(sceneText);
  });
});
