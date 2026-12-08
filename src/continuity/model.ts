export type Direction = "rising" | "falling" | "stable";
export type MarkerValue =
  | { type: "text"; direction: Direction; description: string }
  | { type: "numeric"; value: number; description?: string };
export type ContinuityMarker = MarkerValue & { scene: string; cutFrom?: string };
export interface ContinuityStream {
  id: string;
  name: string;
  type: MarkerValue["type"];
  unit?: string;
  markers: ContinuityMarker[];
}

export interface ContinuityScene {
  id: string;
  title: string;
}

const steps: Record<Direction, number> = { rising: 1, falling: -1, stable: 0 };

export function continuityHistory<T extends ContinuityScene>(
  stream: ContinuityStream,
  scenes: readonly T[],
  cutoff = scenes.length
) {
  const markers = new Map(stream.markers.map((marker) => [marker.scene, marker]));
  let previous: number | undefined;
  return scenes.slice(0, cutoff).flatMap((scene, position) => {
    const marker = markers.get(scene.id);
    if (!marker) return [];
    const value = marker.type === "numeric" ? marker.value :
      previous === undefined ? 0 : previous + steps[marker.direction];
    const direction = marker.type === "text" ? marker.direction :
      previous === undefined ? undefined : value > previous ? "rising" :
        value < previous ? "falling" : "stable";
    previous = value;
    return [{ scene, number: position + 1, marker, value, direction }];
  });
}

/** Minimum plot width in rem for the closest pair of points in reading order. */
export function continuityGraphMinWidth(points: readonly { number: number }[], sceneCount: number): number {
  if (points.length < 2) return 0;
  let smallestGap = sceneCount - 1;
  for (let index = 1; index < points.length; index++) {
    smallestGap = Math.min(smallestGap, points[index].number - points[index - 1].number);
  }
  return (sceneCount - 1) / smallestGap * 3.25;
}

/** Identity paths are relative to the draft's index folder, so a book folder may move. */
export function continuitySceneRef(indexPath: string, scenePath: string): string {
  if (indexPath === scenePath) return ".";
  return scenePath.slice(indexPath.lastIndexOf("/") + 1);
}

export function remapContinuityScenes(
  streams: readonly ContinuityStream[],
  paths: ReadonlyMap<string, string>
): ContinuityStream[] {
  return streams.map((stream) => {
    const moved = new Set(stream.markers.flatMap(({ scene }) => {
      const destination = paths.get(scene);
      return destination && destination !== scene ? [destination] : [];
    }));
    if (!moved.size) return stream;
    const taken = new Set(stream.markers.map((marker) => marker.scene));
    const markers = stream.markers.map((marker) => {
      const destination = paths.get(marker.scene);
      if (destination && destination !== marker.scene) return { ...marker, scene: destination };
      if (!moved.has(marker.scene)) return marker;
      // The incoming scene keeps its attachment. Preserve any earlier marker at
      // the destination as cut history that can be reviewed and reattached.
      let ordinal = 1;
      while (taken.has(`|${ordinal}|${marker.scene}`)) ordinal++;
      const scene = `|${ordinal}|${marker.scene}`;
      taken.add(scene);
      return { ...marker, scene, cutFrom: marker.scene };
    });
    return { ...stream, markers };
  });
}

export function continuityStreams(raw: unknown): ContinuityStream[] {
  return Array.isArray(raw) ? (raw as ContinuityStream[]) : [];
}
export type ContinuityEdit =
  | { kind: "create"; id: string; name: string; type: ContinuityStream["type"]; unit?: string }
  | { kind: "edit"; id: string; patch: Partial<Pick<ContinuityStream, "name" | "type" | "unit">> }
  | { kind: "delete"; id: string; expectedCount: number }
  | { kind: "saveMarker"; id: string; scene: string; value: MarkerValue; expected?: ContinuityMarker | null }
  | { kind: "removeMarker"; id: string; scene: string; expected?: ContinuityMarker }
  | { kind: "reattach"; id: string; from: ContinuityMarker; to?: ContinuityMarker; scene: string; value: MarkerValue };

function sameMarker(a: ContinuityMarker | undefined, b: ContinuityMarker | undefined): boolean {
  return a?.scene === b?.scene && a?.description === b?.description &&
    (a?.type === "text" ? b?.type === "text" && a.direction === b.direction :
      a?.type === "numeric" ? b?.type === "numeric" && a.value === b.value : b === undefined);
}

function validValue(value: MarkerValue): boolean {
  return value.type === "text" ? !!value.description.trim() && value.direction in steps :
    Number.isFinite(value.value);
}

/** Return null if the operation became invalid while its UI was open. */
export function editContinuity(
  streams: ContinuityStream[],
  edit: ContinuityEdit,
  activeScenes: ReadonlySet<string>
): ContinuityStream[] | null {
  const stream = streams.find((entry) => entry.id === edit.id);
  if (edit.kind === "create") {
    if (stream || !edit.name.trim()) return null;
    const { id, name, type, unit } = edit;
    return [...streams, { id, name: name.trim(), type, ...(type === "numeric" && unit?.trim() ? { unit: unit.trim() } : {}), markers: [] }];
  }
  if (!stream) return null;
  if (edit.kind === "delete") {
    if (edit.expectedCount !== stream.markers.length) return null;
    return streams.filter((entry) => entry.id !== stream.id);
  }

  let next: ContinuityStream;
  if (edit.kind === "edit") {
    const { name, type, unit } = { ...stream, ...edit.patch };
    if (!name.trim() || (stream.markers.length > 0 && type !== stream.type)) return null;
    next = {
      id: stream.id, name: name.trim(), type, markers: stream.markers,
      ...(type === "numeric" && unit?.trim() ? { unit: unit.trim() } : {}),
    };
  } else {
    if (edit.kind !== "reattach" && edit.expected !== undefined &&
      !sameMarker(stream.markers.find((marker) => marker.scene === edit.scene), edit.expected ?? undefined)) return null;
    let markers = stream.markers.filter((marker) => marker.scene !== edit.scene);
    if (edit.kind !== "removeMarker") {
      if (!activeScenes.has(edit.scene) || edit.value.type !== stream.type || !validValue(edit.value)) return null;
      if (edit.kind === "reattach") {
        const source = stream.markers.find((marker) => marker.scene === edit.from.scene);
        const destination = stream.markers.find((marker) => marker.scene === edit.scene);
        if (activeScenes.has(edit.from.scene) || !sameMarker(source, edit.from) || !sameMarker(destination, edit.to)) return null;
        markers = markers.filter((marker) => marker.scene !== edit.from.scene);
      }
      markers.push({ ...edit.value, scene: edit.scene });
    }
    next = { ...stream, markers };
  }

  return streams.map((entry) => entry.id === next.id ? next : entry);
}
