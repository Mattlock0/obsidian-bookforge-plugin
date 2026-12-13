import { expect, it } from "vitest";
import { analyzeScene, band, EditingOptions, enabled, toggleCategory, toggleGroup } from "../src/revisions/scene-analysis";
import { countWords } from "../src/lib/wordcount";

function analyze(body: string, options: EditingOptions = {}) {
  const work = analyzeScene(body, options);
  let result = work.next();
  while (!result.done) result = work.next();
  return result.value;
}

it("uses manuscript word boundaries and keeps native offsets across Markdown", () => {
  const body = "One **red** fox.\n\n[[note|Red]] fox! %% secret %% `hidden`";
  const report = analyze(body);
  expect(report.words).toBe(countWords(body));
  expect(report.sentences.map(s => s.words)).toEqual([3, 2]);
  expect(report.frequency.get("red")?.map(s => body.slice(s.from, s.to))).toEqual(["red", "Red"]);
  expect(report.paragraphs).toBe(2);
  expect(report.marks).toEqual([]);
});

it("tags English prose with independent toggle groups", () => {
  const o: EditingOptions = {};
  toggleGroup(o, "syntax", true);
  toggleGroup(o, "prose", true);
  const body = 'She quickly opened the door. The book was written by Tom. “Really really?”\nAt the end of the day, lanterns illuminated the lanterns.';
  const { marks } = analyze(body, o);
  for (const key of ["pronoun", "adv", "verb", "noun", "passive", "double", "filler", "dialogue", "rhythm", "cliche", "repeat"]) {
    expect(marks.some(m => m.key === key), key).toBe(true);
  }
  expect(marks.every(m => m.to > m.from && m.from >= 0 && m.to <= body.length)).toBe(true);
  toggleCategory(o, "syntax", "noun");
  expect(enabled(o, "noun")).toBe(false);
  toggleGroup(o, "syntax", false);
  expect(enabled(o, "verb")).toBe(false);
  expect(enabled(o, "passive")).toBe(true);
  expect(o.selected?.verb).toBe(false);
  expect(o.dim).toBe(false);
  toggleGroup(o, "syntax", true);
  expect(enabled(o, "noun")).toBe(true);
  expect(enabled(o, "verb")).toBe(true);
});

it("handles quick independent clicks after a suspended legacy group", () => {
  const o: EditingOptions = { syntax: false, selected: { verb: true, noun: true } };
  toggleCategory(o, "syntax", "noun");
  expect(enabled(o, "noun")).toBe(true);
  expect(enabled(o, "verb")).toBe(false);
  toggleCategory(o, "syntax", "noun");
  expect(o.syntax).toBe(false);
  toggleGroup(o, "prose", true);
  toggleCategory(o, "prose", "filler");
  expect(enabled(o, "filler")).toBe(false);
  expect(enabled(o, "double")).toBe(true);
  toggleGroup(o, "prose", false);
  expect(enabled(o, "double")).toBe(false);
});

it("respects custom filler phrases and excludes links and code from marks", () => {
  const body = "Really quite odd [words](quite) `quite odd`";
  const report = analyze(body, { prose: true, selected: { filler: true }, fillers: ["quite odd"] });
  expect(report.marks.map(h => body.slice(h.from, h.to))).toEqual(["quite odd"]);
});

it("uses identical length boundaries for charts and rhythm highlights", () => {
  expect([8, 9, 24, 25, 39, 40].map(n => band(n, {}))).toEqual(["short", "normal", "normal", "long", "long", "veryLong"]);
  const o: EditingOptions = { thresholds: [1, 3, 5], prose: true, selected: { rhythm: true } };
  expect(analyze("One two three.", o).marks[0].band).toBe("long");
});

it("paints only the requested viewport while retaining full-scene offsets", () => {
  const body = "Very close.\nReally cold.\nVery dark.";
  const lo = body.indexOf("Really");
  const work = analyzeScene(body, { prose: true, selected: { filler: true } }, false, { lo, hi: body.lastIndexOf("\n") });
  let step = work.next();
  while (!step.done) step = work.next();
  expect(step.value.marks).toEqual([{ key: "filler", from: lo, to: lo + 6 }]);
});

it("reports literal character and word counts and highlights the noun alone", () => {
  const report = analyze("A bird.", { syntax: true, selected: { noun: true } });
  expect(report.characters).toBe(6);
  expect(report.spaces).toBe(7);
  expect(report.words).toBe(2);
  expect(report.marks).toEqual([{ key: "noun", from: 2, to: 6 }]);
});
