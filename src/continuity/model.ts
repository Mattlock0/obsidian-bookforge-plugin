export type Direction = "rising" | "falling" | "stable";
export type MarkerValue = { direction: Direction; development: string };
export type ContinuityMarker = MarkerValue & { scene: string; cutFrom?: string };
export type MarkerPatch = Partial<MarkerValue>;
export interface ContinuityStream {
  id: string;
  name: string;
  color?: string;
  startingTension?: number;
  markers: ContinuityMarker[];
}

export function streamColor(stream: ContinuityStream): string | undefined {
  return typeof stream.color === "string" && /^#[\da-f]{6}$/i.test(stream.color) ? stream.color : undefined;
}

export function startingTension(stream: ContinuityStream): number {
  return Number.isSafeInteger(stream.startingTension) ? stream.startingTension! : 0;
}

export function parseTension(raw: string): number | undefined {
  const n = Number(raw);
  return /^[+-]?\d+$/.test(raw.trim()) && Number.isSafeInteger(n) ? n : undefined;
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
  let tension = startingTension(stream);
  return scenes.slice(0, cutoff).flatMap((scene, position) => {
    const marker = markers.get(scene.id);
    if (!marker) return [];
    const direction = marker.direction;
    tension += steps[direction];
    return [{ scene, number: position + 1, marker, value: tension, direction }];
  });
}

/** Minimum plot width in rem for the closest pair of points in reading order. */
export function continuityGraphMinWidth(points: readonly { number: number }[], sceneCount: number): number {
  if (points.length < 2) return 0;
  const left = Math.min(1, points[0].number);
  let smallestGap = sceneCount - left;
  for (let index = 1; index < points.length; index++) {
    smallestGap = Math.min(smallestGap, points[index].number - points[index - 1].number);
  }
  return (sceneCount - left) / smallestGap * 3.25;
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
type StreamOptions = { color?: string | null; startingTension?: number };
export type ContinuityEdit =
  | ({ kind: "create"; id: string; name: string; marker?: ContinuityMarker } & StreamOptions)
  | ({ kind: "edit"; id: string; name?: string } & StreamOptions)
  | { kind: "delete"; id: string; expectedCount: number }
  | { kind: "saveMarker"; id: string; scene: string; value: MarkerValue; expected?: ContinuityMarker | null }
  | { kind: "patchMarker"; id: string; scene: string; patch: MarkerPatch }
  | { kind: "removeMarker"; id: string; scene: string; expected?: ContinuityMarker }
  | { kind: "moveMarker"; id: string; to: string; marker: ContinuityMarker; name?: string }
  | { kind: "reattach"; id: string; from: ContinuityMarker; to?: ContinuityMarker; scene: string; value: MarkerValue };

function sameMarker(a: ContinuityMarker | undefined, b: ContinuityMarker | undefined): boolean {
  return a?.scene === b?.scene && a?.development === b?.development &&
    a?.direction === b?.direction;
}

function validValue(value: MarkerValue): boolean {
  return Object.prototype.hasOwnProperty.call(steps, value.direction);
}

export function patchContinuityMarker(current: ContinuityMarker, patch: MarkerPatch): ContinuityMarker | null {
  const marker = { ...current, direction: patch.direction ?? current.direction, development: patch.development ?? current.development };
  return validValue(marker) ? marker : null;
}

function configure(stream: ContinuityStream, edit: StreamOptions & { name?: string }): ContinuityStream | null {
  const next = { ...stream, name: edit.name?.trim() ?? stream.name };
  if (!next.name) return null;
  if (edit.color === null) delete next.color;
  else if (edit.color !== undefined) {
    next.color = edit.color;
    if (!streamColor(next)) return null;
  }
  if (edit.startingTension !== undefined) {
    if (!Number.isSafeInteger(edit.startingTension)) return null;
    next.startingTension = edit.startingTension;
  }
  return next;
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
    const { id, name, marker } = edit;
    if (marker && (!activeScenes.has(marker.scene) || !validValue(marker) ||
      streams.some((entry) => entry.name.toLowerCase() === name.trim().toLowerCase()))) return null;
    const created = configure({ id, name, markers: marker ? [marker] : [] }, edit);
    return created ? [...streams, created] : null;
  }
  if (!stream) return null;
  if (edit.kind === "moveMarker") {
    const { marker } = edit;
    let target = streams.find((entry) => entry.id === edit.to);
    let destination = streams;
    const source = stream.markers.find((entry) => entry.scene === marker.scene);
    const name = edit.name?.trim();
    if (!target && name && source &&
      !streams.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
      target = { id: edit.to, name, markers: [] };
      destination = [...streams, target];
    }
    if (!source || !target || !activeScenes.has(source.scene) ||
      !sameMarker(source, marker) || target.markers.some((entry) => entry.scene === source.scene)) return null;
    return destination.map((entry) => entry === stream ? { ...entry, markers: entry.markers.filter((item) => item !== source) } :
      entry === target ? { ...entry, markers: [...entry.markers, source] } : entry);
  }
  if (edit.kind === "delete") {
    if (edit.expectedCount !== stream.markers.length) return null;
    return streams.filter((entry) => entry.id !== stream.id);
  }

  let next: ContinuityStream;
  if (edit.kind === "edit") {
    const configured = configure(stream, edit);
    if (!configured) return null;
    next = configured;
  } else if (edit.kind === "patchMarker") {
    const current = stream.markers.find((marker) => marker.scene === edit.scene);
    if (!current || !activeScenes.has(edit.scene)) return null;
    const marker = patchContinuityMarker(current, edit.patch);
    if (!marker) return null;
    next = { ...stream, markers: stream.markers.map((entry) => entry === current ? marker : entry) };
  } else {
    if (edit.kind !== "reattach" && edit.expected !== undefined &&
      !sameMarker(stream.markers.find((marker) => marker.scene === edit.scene), edit.expected ?? undefined)) return null;
    let markers = stream.markers.filter((marker) => marker.scene !== edit.scene);
    if (edit.kind !== "removeMarker") {
      if (!activeScenes.has(edit.scene) || !validValue(edit.value)) return null;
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
