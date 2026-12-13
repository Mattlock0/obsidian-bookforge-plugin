export type Direction = "rising" | "falling" | "stable";
export type MarkerValue = { direction: Direction; development: string };
export type ContinuityMarker = MarkerValue & { scene: string; cutFrom?: string };
export type MarkerPatch = Partial<MarkerValue>;
export interface ContinuityMap {
  id: string;
  name: string;
  color?: string;
  startingTension?: number;
  markers: ContinuityMarker[];
}

export function mapColor(map: ContinuityMap): string | undefined {
  return typeof map.color === "string" && /^#[\da-f]{6}$/i.test(map.color) ? map.color : undefined;
}

export function startingTension(map: ContinuityMap): number {
  return Number.isSafeInteger(map.startingTension) ? map.startingTension! : 0;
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
  map: ContinuityMap,
  scenes: readonly T[],
  cutoff = scenes.length
) {
  const markers = new Map(map.markers.map((marker) => [marker.scene, marker]));
  let tension = startingTension(map);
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
  maps: readonly ContinuityMap[],
  paths: ReadonlyMap<string, string>
): ContinuityMap[] {
  return maps.map((map) => {
    const moved = new Set(map.markers.flatMap(({ scene }) => {
      const destination = paths.get(scene);
      return destination && destination !== scene ? [destination] : [];
    }));
    if (!moved.size) return map;
    const taken = new Set(map.markers.map((marker) => marker.scene));
    const markers = map.markers.map((marker) => {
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
    return { ...map, markers };
  });
}

export function continuityMaps(raw: unknown): ContinuityMap[] {
  return Array.isArray(raw) ? (raw as ContinuityMap[]) : [];
}
type MapOptions = { color?: string | null; startingTension?: number };
export type ContinuityEdit =
  | ({ kind: "create"; id: string; name: string; marker?: ContinuityMarker } & MapOptions)
  | ({ kind: "edit"; id: string; name?: string } & MapOptions)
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

function configure(map: ContinuityMap, edit: MapOptions & { name?: string }): ContinuityMap | null {
  const next = { ...map, name: edit.name?.trim() ?? map.name };
  if (!next.name) return null;
  if (edit.color === null) delete next.color;
  else if (edit.color !== undefined) {
    next.color = edit.color;
    if (!mapColor(next)) return null;
  }
  if (edit.startingTension !== undefined) {
    if (!Number.isSafeInteger(edit.startingTension)) return null;
    next.startingTension = edit.startingTension;
  }
  return next;
}

/** Return null if the operation became invalid while its UI was open. */
export function editContinuity(
  maps: ContinuityMap[],
  edit: ContinuityEdit,
  activeScenes: ReadonlySet<string>
): ContinuityMap[] | null {
  const map = maps.find((entry) => entry.id === edit.id);
  if (edit.kind === "create") {
    if (map || !edit.name.trim()) return null;
    const { id, name, marker } = edit;
    if (marker && (!activeScenes.has(marker.scene) || !validValue(marker) ||
      maps.some((entry) => entry.name.toLowerCase() === name.trim().toLowerCase()))) return null;
    const created = configure({ id, name, markers: marker ? [marker] : [] }, edit);
    return created ? [...maps, created] : null;
  }
  if (!map) return null;
  if (edit.kind === "moveMarker") {
    const { marker } = edit;
    let target = maps.find((entry) => entry.id === edit.to);
    let destination = maps;
    const source = map.markers.find((entry) => entry.scene === marker.scene);
    const name = edit.name?.trim();
    if (!target && name && source &&
      !maps.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
      target = { id: edit.to, name, markers: [] };
      destination = [...maps, target];
    }
    if (!source || !target || !activeScenes.has(source.scene) ||
      !sameMarker(source, marker) || target.markers.some((entry) => entry.scene === source.scene)) return null;
    return destination.map((entry) => entry === map ? { ...entry, markers: entry.markers.filter((item) => item !== source) } :
      entry === target ? { ...entry, markers: [...entry.markers, source] } : entry);
  }
  if (edit.kind === "delete") {
    if (edit.expectedCount !== map.markers.length) return null;
    return maps.filter((entry) => entry.id !== map.id);
  }

  let next: ContinuityMap;
  if (edit.kind === "edit") {
    const configured = configure(map, edit);
    if (!configured) return null;
    next = configured;
  } else if (edit.kind === "patchMarker") {
    const current = map.markers.find((marker) => marker.scene === edit.scene);
    if (!current || !activeScenes.has(edit.scene)) return null;
    const marker = patchContinuityMarker(current, edit.patch);
    if (!marker) return null;
    next = { ...map, markers: map.markers.map((entry) => entry === current ? marker : entry) };
  } else {
    if (edit.kind !== "reattach" && edit.expected !== undefined &&
      !sameMarker(map.markers.find((marker) => marker.scene === edit.scene), edit.expected ?? undefined)) return null;
    let markers = map.markers.filter((marker) => marker.scene !== edit.scene);
    if (edit.kind !== "removeMarker") {
      if (!activeScenes.has(edit.scene) || !validValue(edit.value)) return null;
      if (edit.kind === "reattach") {
        const source = map.markers.find((marker) => marker.scene === edit.from.scene);
        const destination = map.markers.find((marker) => marker.scene === edit.scene);
        if (activeScenes.has(edit.from.scene) || !sameMarker(source, edit.from) || !sameMarker(destination, edit.to)) return null;
        markers = markers.filter((marker) => marker.scene !== edit.from.scene);
      }
      markers.push({ ...edit.value, scene: edit.scene });
    }
    next = { ...map, markers };
  }

  return maps.map((entry) => entry.id === next.id ? next : entry);
}
