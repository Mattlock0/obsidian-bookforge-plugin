import { describe, expect, it } from "vitest";
import { EditorPlaces } from "../src/views/editor-place";
describe("EditorPlaces (where you were in each scene)", () => {
  const place = (over: Partial<{ anchor: number; head: number; docLength: number; scroll: string | null; focus: boolean }> = {}) => ({
    anchor: 40,
    head: 52,
    docLength: 100,
    scroll: "snapshot" as string | null,
    focus: false,
    ...over,
  });

  it("returns nothing for a scene it hasn't seen", () => {
    expect(new EditorPlaces<string>().recall("a.md", 10)).toBeNull();
  });

  it("gives back the selection and the scroll for the same text", () => {
    const places = new EditorPlaces<string>();
    places.remember("a.md", place());
    expect(places.recall("a.md", 100)).toEqual({ anchor: 40, head: 52, scroll: "snapshot", focus: false });
  });

  it("keeps scenes apart", () => {
    const places = new EditorPlaces<string>();
    places.remember("a.md", place({ anchor: 1, head: 1 }));
    places.remember("b.md", place({ anchor: 9, head: 9 }));
    expect(places.recall("a.md", 100)?.head).toBe(1);
    expect(places.recall("b.md", 100)?.head).toBe(9);
  });

  it("drops the scroll and clamps the selection when the text changed length", () => {
    const places = new EditorPlaces<string>();
    places.remember("a.md", place({ anchor: 80, head: 95 }));
    expect(places.recall("a.md", 90)).toEqual({ anchor: 80, head: 90, scroll: null, focus: false });
    places.remember("a.md", place({ anchor: 80, head: 95 }));
    expect(places.recall("a.md", 0)).toEqual({ anchor: 0, head: 0, scroll: null, focus: false });
  });

  it("hands focus back once, not on every later rebuild", () => {
    const places = new EditorPlaces<string>();
    places.remember("a.md", place({ focus: true }));
    expect(places.recall("a.md", 100)?.focus).toBe(true);
    expect(places.recall("a.md", 100)?.focus).toBe(false);
  });

  it("a newer place replaces the older one", () => {
    const places = new EditorPlaces<string>();
    places.remember("a.md", place({ head: 5 }));
    places.remember("a.md", place({ head: 70 }));
    expect(places.recall("a.md", 100)?.head).toBe(70);
  });

  it("forgets the scene used longest ago past its limit", () => {
    const places = new EditorPlaces<string>(2);
    places.remember("a.md", place());
    places.remember("b.md", place());
    places.remember("a.md", place()); // a is now the most recent
    places.remember("c.md", place());
    expect(places.recall("b.md", 100)).toBeNull();
    expect(places.recall("a.md", 100)).not.toBeNull();
    expect(places.recall("c.md", 100)).not.toBeNull();
  });

  it("forget removes one scene", () => {
    const places = new EditorPlaces<string>();
    places.remember("a.md", place());
    places.forget("a.md");
    expect(places.recall("a.md", 100)).toBeNull();
  });
});
