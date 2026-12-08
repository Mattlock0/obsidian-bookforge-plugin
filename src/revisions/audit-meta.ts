/**
 * Per-scene revision-audit metadata I/O. Mirrors `scenes/scene-meta.ts` exactly
 * (read from the metadata cache, write via `fileManager.processFrontMatter` so the
 * prose body is never touched), but kept SEPARATE so the StoryLine-compatible
 * `SceneMeta` field set stays untouched.
 *
 * Storage: the 14 scene checkpoints live under a single nested object key
 * `revScene` (only ticked checks are stored), plus a freeform `revSceneNote`.
 * Cleared checks/notes are deleted. Legacy `revArc` fields are left untouched.
 */

import type { App, TFile } from "obsidian";
import { asRecord } from "../lib/frontmatter";
import { OpeningType } from "./openings";

const SCENE_KEY = "revScene";
const NOTE_KEY = "revSceneNote";
const PURPOSE_KEY = "revPurpose";
const VERDICT_KEY = "revVerdict";
const OPENING_KEY = "revOpening";

/** Lift-out test verdict: does this scene earn its place? */
export type SceneVerdict = "keep" | "cut" | "merge";
const VERDICTS: SceneVerdict[] = ["keep", "cut", "merge"];
const OPENINGS: OpeningType[] = ["action", "dialogue", "thought", "reflection", "unknown"];

export interface SceneAudit {
  /** Ticked scene-level checkpoints (only `true` ones are present). Keys are
   *  shipped `SceneCheckId`s or custom `sc-…` ids from Customize; a stale id
   *  (a since-removed custom) is read back too and simply not rendered. */
  checks: Partial<Record<string, boolean>>;
  /** Freeform revision note for the scene. */
  note?: string;
  /** Lift-out test cascade note ("if removed, what breaks?"). */
  purpose?: string;
  /** Lift-out verdict. */
  verdict?: SceneVerdict;
  /** Manual override of the heuristic opening classification. */
  opening?: OpeningType;
}

/** A patch for `writeSceneAudit`: any subset of fields to set/clear. */
export interface SceneAuditPatch {
  checks?: Partial<Record<string, boolean>>;
  note?: string;
  purpose?: string;
  verdict?: SceneVerdict | "";
  opening?: OpeningType | "";
}

/** Read a scene's audit state from the metadata cache. */
export function readSceneAudit(app: App, file: TFile): SceneAudit {
  const fm: Record<string, unknown> =
    app.metadataCache.getFileCache(file)?.frontmatter ?? {};
  const raw = fm[SCENE_KEY];
  const checks: Partial<Record<string, boolean>> = {};
  if (raw && typeof raw === "object") {
    // Every ticked key, not just the shipped 14 — custom checkpoints live here too.
    for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
      if (v === true) checks[id] = true;
    }
  }
  const note = typeof fm[NOTE_KEY] === "string" ? fm[NOTE_KEY] : undefined;
  const purpose = typeof fm[PURPOSE_KEY] === "string" ? fm[PURPOSE_KEY] : undefined;
  const rawVerdict = fm[VERDICT_KEY];
  const verdict =
    typeof rawVerdict === "string" && (VERDICTS as string[]).includes(rawVerdict)
      ? (rawVerdict as SceneVerdict)
      : undefined;
  const rawOpening = fm[OPENING_KEY];
  const opening =
    typeof rawOpening === "string" && (OPENINGS as string[]).includes(rawOpening)
      ? (rawOpening as OpeningType)
      : undefined;
  return { checks, note, purpose, verdict, opening };
}

/**
 * Merge a patch into a scene's audit frontmatter. Only the checkpoints present in
 * `patch.checks` are touched; setting `false` clears that check. A blank note
 * clears the note key. Empty objects are removed so cleared scenes leave no trace.
 */
export async function writeSceneAudit(
  app: App,
  file: TFile,
  patch: SceneAuditPatch
): Promise<void> {
  await app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
    if (patch.checks) {
      const cur: Record<string, unknown> = { ...asRecord(fm[SCENE_KEY]) };
      // Only the ids in the patch are touched; unknown/stale ids already stored stay.
      for (const [id, on] of Object.entries(patch.checks)) {
        if (on) cur[id] = true;
        else delete cur[id];
      }
      if (Object.keys(cur).length === 0) delete fm[SCENE_KEY];
      else fm[SCENE_KEY] = cur;
    }
    if (patch.note !== undefined) {
      if (patch.note.trim()) fm[NOTE_KEY] = patch.note;
      else delete fm[NOTE_KEY];
    }
    if (patch.purpose !== undefined) {
      if (patch.purpose.trim()) fm[PURPOSE_KEY] = patch.purpose;
      else delete fm[PURPOSE_KEY];
    }
    if (patch.verdict !== undefined) {
      if (patch.verdict) fm[VERDICT_KEY] = patch.verdict;
      else delete fm[VERDICT_KEY];
    }
    if (patch.opening !== undefined) {
      if (patch.opening) fm[OPENING_KEY] = patch.opening;
      else delete fm[OPENING_KEY];
    }
  });
}
