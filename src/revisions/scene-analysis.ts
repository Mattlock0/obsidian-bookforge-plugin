import { countWords, maskMarkdown, stripMarkdown, tokenizeWordsWithOffsets } from "../lib/wordcount";
import { readability } from "../insight/analysis";
import { maskEditingProse } from "./editing";
import {
  FILLER_PHRASES, FILLER_STRONG, WS_CLICHE_RE_EN, WsSpan, WsToken,
  findDialogue, findIllusions, findMisused, findPassive, findRepetitions,
  isVaguePronoun, posBucket, splitSentences, tagTokens, tokenizeLine,
  wsPhraseRe, wsPhraseSpans,
} from "./english";

export const syntax = ["noun", "pronoun", "verb", "adj", "adv", "conj"] as const;
export const prose = ["filler", "passive", "double", "confused", "vague", "cliche", "dialogue", "rhythm", "repeat"] as const;
export const categories = [...syntax, ...prose];
export type Category = typeof categories[number];
export type Group = "syntax" | "prose";
export type Band = "short" | "normal" | "long" | "veryLong";
export type Paint = "text" | "background" | "underline";
export const defaults = {
  noun: "#5294e2", pronoun: "#16afbe", verb: "#39ac72", adj: "#aa7ae5", adv: "#e69639", conj: "#dc75ad",
  filler: "#dd8245", passive: "#c16cc7", double: "#dc5555", confused: "#5490da", vague: "#da718a",
  cliche: "#a685cf", dialogue: "#3da6ce", repeat: "#ceae38",
  short: "#49ae76", normal: "#949598", long: "#e0b337", veryLong: "#dd5959",
};
export type Color = keyof typeof defaults;
export interface EditingOptions {
  syntax?: boolean;
  prose?: boolean;
  selected?: Partial<Record<Category, boolean>>;
  dim?: boolean;
  colors?: Partial<Record<Color, string>>;
  styles?: Partial<Record<Category, Paint>>;
  thresholds?: [number, number, number];
  fillers?: string[];
  expanded?: Record<string, boolean>;
}
export const defaultFillers = [...FILLER_STRONG, ...FILLER_PHRASES];
export const limits = (o: EditingOptions): [number, number, number] => o.thresholds ?? [8, 25, 40];
export function band(n: number, o: EditingOptions): Band {
  const [short, long, veryLong] = limits(o);
  return n <= short ? "short" : n < long ? "normal" : n < veryLong ? "long" : "veryLong";
}
export function color(key: Color, o: EditingOptions): string {
  const value = o.colors?.[key];
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : defaults[key];
}
export function paint(key: Category, o: EditingOptions): Paint {
  if (syntax.some(k => k === key)) return "text";
  return o.styles?.[key] ?? (key === "dialogue" || key === "rhythm" ? "background" : "underline");
}
export function enabled(o: EditingOptions, key: Category): boolean {
  return !!o.selected?.[key] && !!(syntax.some(k => k === key) ? o.syntax : o.prose);
}
export function toggleGroup(o: EditingOptions, group: Group, value: boolean) {
  const selected = o.selected ??= {};
  for (const key of group === "syntax" ? syntax : prose) selected[key] = value;
  o[group] = value;
  if (group === "syntax") o.dim = value;
}

export function toggleCategory(o: EditingOptions, group: Group, key: Category) {
  // Previously the master switch could hide an entire saved selection.
  // Starting again with one button should only turn on that category.
  const selected = o.selected ??= {};
  if (!o[group]) {
    for (const k of group === "syntax" ? syntax : prose) selected[k] = false;
  }
  selected[key] = !selected[key];
  o[group] = (group === "syntax" ? syntax : prose).some(k => selected[k]);
}

export interface Sentence extends WsSpan { words: number }
export interface Mark extends WsSpan { key: Category; band?: Band }
export interface SceneReport {
  words: number;
  characters: number;
  spaces: number;
  paragraphs: number;
  grade: number;
  sentences: Sentence[];
  frequency: Map<string, WsSpan[]>;
  marks: Mark[];
}

let lastFillers: string[] | undefined;
let fillerPattern: RegExp | null;
function fillers(o: EditingOptions) {
  const list = o.fillers ?? defaultFillers;
  if (lastFillers !== list) {
    lastFillers = list;
    fillerPattern = wsPhraseRe(list.map(word => word.replace(/[{}]/g, "")));
  }
  return fillerPattern;
}

/** Yield at line boundaries so the host can cancel obsolete work or give typing priority. */
export function* analyzeScene(body: string, o: EditingOptions, report = true, visible?: { lo: number; hi: number }): Generator<void, SceneReport> {
  const masked = maskEditingProse(body, maskMarkdown);
  const marks: Mark[] = [];
  const sentences: Sentence[] = [];
  const frequency = new Map<string, WsSpan[]>();
  const all: WsToken[] = [];
  const on = (key: Category) => enabled(o, key);
  let offset = visible?.lo ?? 0;
  for (const line of masked.slice(offset, visible?.hi).split("\n")) {
    const add = (key: Category, spans: WsSpan[]) => {
      for (const { from, to } of spans) marks.push({ key, from: offset + from, to: offset + to });
    };
    if (report || on("rhythm")) {
      for (const sentence of splitSentences(line)) {
        const words = countWords(sentence.text, { stripFrontmatter: false });
        if (!words) continue;
        const from = offset + sentence.from + line.slice(sentence.from, sentence.to).search(/\S/);
        const to = offset + sentence.to;
        sentences.push({ from, to, words });
        if (on("rhythm")) marks.push({ key: "rhythm", from, to, band: band(words, o) });
      }
    }
    if (o.syntax || o.prose) {
      const tokens = tagTokens(tokenizeLine(line), line);
      for (const [i, token] of tokens.entries()) {
        const key = token.tag === "PRON" ? "pronoun" : posBucket(token.tag ?? "");
        if (key && on(key)) add(key, [token]);
        if (on("vague") && isVaguePronoun(token, tokens[i + 1], tokens.slice(i + 1, i + 8))) add("vague", [token]);
        if (on("repeat")) all.push({ ...token, from: offset + token.from, to: offset + token.to });
      }
      if (on("filler")) add("filler", wsPhraseSpans(fillers(o), line));
      if (on("passive")) add("passive", findPassive(tokens));
      if (on("double")) add("double", findIllusions(tokens, line));
      if (on("confused")) add("confused", findMisused(tokens, line));
      if (on("cliche")) add("cliche", wsPhraseSpans(WS_CLICHE_RE_EN, line));
      if (on("dialogue")) add("dialogue", findDialogue(line));
    }
    offset += line.length + 1;
    yield;
  }
  if (on("repeat")) for (const span of findRepetitions(all, 100, 5)) marks.push({ ...span, key: "repeat" });
  marks.sort((a, b) => a.from - b.from || b.to - a.to);
  const plain = report ? stripMarkdown(body, { stripFrontmatter: false }).replace(/[*_~]|^#+\s*/gm, "").trim() : "";
  if (report) {
    const text = maskMarkdown(body, { stripFrontmatter: false });
    for (const span of tokenizeWordsWithOffsets(text)) {
      const word = text.slice(span.from, span.to).toLowerCase();
      const occurrences = frequency.get(word) ?? [];
      occurrences.push(span);
      frequency.set(word, occurrences);
    }
  }
  return {
    words: report ? countWords(body, { stripFrontmatter: false }) : 0,
    characters: Array.from(plain.replace(/\s/g, "")).length,
    spaces: Array.from(plain).length,
    paragraphs: plain.split(/\n\s*\n/).filter(Boolean).length,
    grade: report ? readability(body).grade : 0,
    sentences, frequency, marks,
  };
}
