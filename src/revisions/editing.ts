import { scanDeviations, StyleEntry } from "./stylesheet";

/** Preserve body offsets. Mask balanced parentheses in Markdown destinations
 * before the shared masker, which stops at the first closing parenthesis. */
export function maskEditingProse(body: string, mask: (s: string, opts: { stripFrontmatter: boolean }) => string): string {
  const blank = (s: string) => s.replace(/[^\r\n]/g, " ");
  const prepared = body
    .replace(/^ {0,3}~~~[^\n]*\n[\s\S]*?^ {0,3}~~~+[ \t]*\r?$/gm, blank)
    .replace(/\]\((?:[^()\n]|\([^()\n]*\))*\)/g, s => "](" + blank(s.slice(2, -1)) + ")");
  return mask(prepared, { stripFrontmatter: false })
    .replace(/(?:https?:\/\/|www\.)(?:[^\s<>"“”()]|\([^()\s]*\))+/gi, blank);
}

export interface Finding {
  from: number;
  to: number;
  verify: string;
  entryId?: string;
  canonical?: string;
  missing?: "open" | "close";
  mark?: string;
}

export function spelling(body: string, prose: string, entries: StyleEntry[]): Finding[] {
  return scanDeviations(prose, entries)
    .filter(h => body.slice(h.from, h.to) === h.variant)
    .map(h => ({ from: h.from, to: h.to, verify: h.variant, entryId: h.entryId, canonical: h.canonical }))
    .sort((a, b) => a.from - b.from || b.to - a.to);
}

const pairs: Record<string, string> = { "(": ")", "“": "”", "‘": "’" };
const word = /[\p{L}\p{N}]/u;

/** Classify both kinds together so converting just one end of a quotation
 * doesn't introduce a spurious punctuation warning. Keep original offsets. */
export function scanMarks(prose: string) {
  const punctuation: Finding[] = [];
  const quotes: Finding[] = [];
  const pending = new Map<string, number[]>();
  const report = (at: number, missing: "open" | "close", mark: string) =>
    punctuation.push({ from: at, to: at + 1, verify: prose.charAt(at), missing, mark });
  let last = 0;
  let previousOpening = -2;
  for (const m of prose.matchAll(/[()“”‘’"']/g)) {
    const at = m.index;
    const c = m[0];
    // Emphasis markers may sit between the quote and the surrounding prose.
    let left = at - 1;
    while (left >= 0 && /[*_~]/.test(prose.charAt(left))) left--;
    const before = prose.charAt(left);
    const after = prose.charAt(at + 1);
    const between = prose.slice(last, at);
    last = at + 1;
    const straight = c === '"' || c === "'";
    const single = c === "'" || c === "’" || c === "‘";
    const opener = single ? "‘" : c === "(" || c === ")" ? "(" : "“";
    const stack = pending.get(opener) ?? [];
    // Leave escaped literals and likely feet/inch marks alone.
    const measurement = /\d/.test(before) && (!stack.length ||
      (c === "'" && /^\s*\d/.test(prose.slice(at + 1, at + 6))) ||
      (c === '"' && /\d['′]\s*\d{1,2}$/.test(prose.slice(Math.max(0, at - 8), at))));
    if (straight && (before === "\\" || measurement)) continue;
    const apostrophe = (c === "'" || c === "’") && (
      (word.test(before) && word.test(after)) ||
      (!stack.length && /[sS]/.test(before)) ||
      (!word.test(before) && /^(?:\d{2}s?\b|tis\b|twas\b|em\b|cause\b|til\b|round\b|bout\b)/i.test(prose.slice(at + 1, at + 8)))
    );
    const starts = !before || /[\s([{“‘—–:]/.test(before) || previousOpening === left;
    const opens = straight
      ? !apostrophe && starts && (!!after && !/\s/.test(after) || !stack.length)
      : c === opener;
    if (straight) {
      quotes.push({ from: at, to: at + 1, verify: c, canonical: opens ? opener : pairs[opener] });
    }
    if (apostrophe) continue;
    if (opens) {
      previousOpening = at;
      if (stack.length && c !== "(" && /\n\s*$/.test(between)) continue;
      stack.push(at);
      pending.set(opener, stack);
    } else if (stack.length) {
      stack.pop();
    } else {
      report(at, "open", straight ? c : opener);
    }
  }
  for (const [char, offsets] of pending) {
    for (const at of offsets) {
      const original = prose.charAt(at);
      report(at, "close", original === '"' || original === "'" ? original : pairs[char]);
    }
  }
  punctuation.sort((a, b) => a.from - b.from);
  return { punctuation, quotes };
}

/** Apply only reviewed ranges. Preserve all other bytes, including mixed EOLs. */
export function replaceReviewed(body: string, snapshot: string, targets: Finding[]) {
  if (body !== snapshot) return { body, applied: [] };
  const applied: Finding[] = [];
  let end = 0;
  const chunks: string[] = [];
  for (const hit of targets) {
    if (!hit.canonical || hit.from < end || body.slice(hit.from, hit.to) !== hit.verify) continue;
    chunks.push(body.slice(end, hit.from), hit.canonical);
    applied.push(hit);
    end = hit.to;
  }
  return { body: chunks.join("") + body.slice(end), applied };
}
