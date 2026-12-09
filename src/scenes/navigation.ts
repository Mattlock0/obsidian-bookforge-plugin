import { chapterRuns } from "../outliner/outline";
import type { StructureGroup } from "../outliner/structure";

type Destination = { index: number } | { error: "boundary" | "chapter" };

/** Chapter commands leave and enter whole runs, with unassigned notes blocking the jump. */
export function chapterDestination(
  scenes: ReadonlyArray<{ title: string; chapter?: string }>,
  chapters: StructureGroup[] | undefined,
  index: number,
  direction: -1 | 1
): Destination {
  const { runs } = chapterRuns(scenes, chapters);
  const source = runs.find((run) => run.indices.includes(index));
  if (!source) return { error: "chapter" };
  const neighbor = direction === 1
    ? source.indices[source.indices.length - 1] + 1
    : source.indices[0] - 1;
  if (neighbor < 0 || neighbor >= scenes.length) return { error: "boundary" };
  const target = runs.find((run) => run.indices.includes(neighbor));
  return target ? { index: target.indices[0] } : { error: "chapter" };
}
