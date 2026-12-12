import type { ContinuityEdit, ContinuityMarker, ContinuityStream, MarkerPatch } from "./model";

/** One fixed scene in an autosaving dialog. Each stream has its own write order.
 * A rejected assignment must never patch the marker that won the race. */
export class MarkerSession {
  private entries = new Map<string, { marker: ContinuityMarker; pending: Promise<boolean> }>();

  constructor(private scene: string, private save: (edit: ContinuityEdit) => Promise<boolean>) {}

  select(stream: ContinuityStream) {
    const { id } = stream;
    const previous = this.entries.get(id);
    if (previous) return previous;
    const scene = this.scene;
    const existing = stream.markers.find((marker) => marker.scene === scene);
    const value = { direction: "stable", development: "" } as const;
    const entry = {
      marker: existing ?? { scene, ...value },
      pending: existing ? Promise.resolve(true) : this.save({ kind: "saveMarker", id, scene, value, expected: null }),
    };
    this.entries.set(id, entry);
    return entry;
  }

  patch(stream: ContinuityStream, patch: MarkerPatch): Promise<boolean> {
    const entry = this.select(stream);
    entry.marker = { ...entry.marker, ...patch };
    entry.pending = entry.pending.then((ok) => ok && this.save({
      kind: "patchMarker", id: stream.id, scene: this.scene, patch,
    }));
    return entry.pending;
  }
}
