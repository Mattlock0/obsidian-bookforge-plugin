import { expect, it } from "vitest";
import { maskEditingProse, scanMarks, spelling, replaceReviewed } from "../src/revisions/editing";
import { maskMarkdown } from "../src/lib/wordcount";
import { editSpelling, StyleEntry } from "../src/revisions/stylesheet";

const punctuation = (text: string) => scanMarks(text).punctuation;
const entries: StyleEntry[] = [{ id: "old", kind: "term", canonical: "colour", variants: ["color", "Color"] }];
const scan = (body: string) => spelling(body, maskMarkdown(body), entries);

it("recognizes continued dialogue, nested quotations, possessives and contractions", () => {
  expect(punctuation("“I remember.\n\n“We didn’t hear ‘hello’ (or (goodbye)).”")).toEqual([]);
  expect(punctuation(`"We can't leave.\n\n"The dogs' owner said 'stay'."`)).toEqual([]);
});

it("reports the surviving mark and the missing partner", () => {
  expect(punctuation(") end” (start ‘oops").map(h => [h.from, h.mark])).toEqual([[0, "("], [5, "“"], [7, ")"], [14, "’"]]);
  expect(punctuation('hello"').map(h => h.missing)).toEqual(["open"]);
  expect(punctuation('"hello').map(h => h.missing)).toEqual(["close"]);
});

it("keeps visible labels and formatted prose at original offsets", () => {
  const body = "Color [color](color) [[color|color]] **color** %%color%% `color` discolor";
  const hits = scan(body);
  expect(hits.map(h => h.from)).toEqual([0, 7, 29, 39]);
  expect(replaceReviewed(body, body, hits).body).toBe("colour [colour](color) [[color|colour]] **colour** %%color%% `color` discolor");
});

it("skips stale snapshots and replaces every occurrence through length changes", () => {
  const body = "Color\r\ncolor color";
  const hits = scan(body);
  expect(replaceReviewed(body + "!", body, hits).applied).toEqual([]);
  const result = replaceReviewed(body, body, hits);
  expect(result.body).toBe("colour\r\ncolour colour");
});

it("skips URLs, parenthesized destinations, comments and code while keeping offsets", () => {
  const body = "color [Color](https://example.org/(color)) (https://example.org/color) %% ( %%\n~~~\ncolor )\n~~~\ncolor";
  const prose = maskEditingProse(body, maskMarkdown);
  expect(punctuation(prose)).toEqual([]);
  expect(spelling(body, prose, entries).map(h => h.from)).toEqual([0, 7, body.lastIndexOf("color")]);
});

it("converts nested dialogue, contractions, possessives and abbreviated years", () => {
  const body = `"'Don't forget,' she said." The dogs' toys from the '90s.`;
  const { quotes, punctuation } = scanMarks(body);
  expect(punctuation).toEqual([]);
  const result = replaceReviewed(body, body, quotes);
  expect(result.body).toBe("“‘Don’t forget,’ she said.” The dogs’ toys from the ’90s.");
  expect(scanMarks(result.body)).toEqual({ quotes: [], punctuation: [] });
});

it("supports one-end conversion without phantom punctuation issues", () => {
  const body = '"Hello."';
  const { quotes } = scanMarks(body);
  const partial = replaceReviewed(body, body, quotes.slice(0, 1)).body;
  expect(partial).toBe('“Hello."');
  expect(scanMarks(partial).punctuation).toEqual([]);
  expect(scanMarks(partial).quotes[0].canonical).toBe("”");
});

it("leaves measurements, inline code, comments and link destinations untouched", () => {
  const body = `5'10" and 12" — ["go"](path "title") %% "skip" %% \`"code"\``;
  const { quotes } = scanMarks(maskEditingProse(body, maskMarkdown));
  expect(replaceReviewed(body, body, quotes).body).toBe(body.replace('"go"', "“go”"));
});

it("handles emphasized speech and height measurements within dialogue", () => {
  const body = `**"I'm 5'10" tall,"** she said.`;
  const marks = scanMarks(body);
  expect(marks.punctuation).toEqual([]);
  expect(replaceReviewed(body, body, marks.quotes).body).toBe(`**“I’m 5'10" tall,”** she said.`);
});

it("edits the selected spelling by ID without losing sibling edits or legacy metadata", () => {
  const first: StyleEntry = { ...entries[0], note: "legacy" };
  const second = { ...first, id: "second" };
  const current = editSpelling([first, second], first.id, "grey", ["gray"]);
  expect(editSpelling(current, second.id, "centre", ["center"])).toEqual([
    { ...first, canonical: "grey", variants: ["gray"] },
    { ...second, canonical: "centre", variants: ["center"] },
  ]);
  expect(editSpelling([], first.id, "grey", ["gray"])).toEqual([]);
});
