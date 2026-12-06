import { describe, expect, it } from "vitest";
import { chapterDestination } from "../src/scenes/navigation";

describe("chapter commands", () => {
  const scenes = [
    { title: "A", chapter: "One" },
    { title: "B", chapter: "One" },
    { title: "C", chapter: "One" },
    { title: "D", chapter: "One" },
    { title: "Unassigned" },
    { title: "E", chapter: "Three" },
  ];
  const chapters = [
    { id: "one", title: "One", firstScene: "A" },
    { id: "two", title: "One", firstScene: "C" },
  ];

  it("uses the first scene of the adjacent run even for repeated titles", () => {
    expect(chapterDestination(scenes, chapters, 1, 1)).toEqual({ index: 2 });
    expect(chapterDestination(scenes, chapters, 3, -1)).toEqual({ index: 0 });
  });

  it("rejects a draft boundary or unassigned source or destination", () => {
    expect(chapterDestination(scenes, chapters, 1, -1)).toEqual({ error: "boundary" });
    expect(chapterDestination(scenes, chapters, 3, 1)).toEqual({ error: "chapter" });
    expect(chapterDestination(scenes, chapters, 4, 1)).toEqual({ error: "chapter" });
  });
});
