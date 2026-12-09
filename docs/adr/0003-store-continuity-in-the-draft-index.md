# Store continuity in the draft index

Store continuity stream definitions and their scene markers together under `inkswell` in the draft index. Draft copies can carry the entire history, and a scene rename can update its marker references in the same transaction as the manuscript scene list. Derive reading order from the current manuscript so a reorder requires no marker writes.

Keep markers whose scenes are outside the manuscript. Plan exposes them for reattachment or removal, while graphs and queries use the scenes in the current draft.

Identify scenes by their Longform paths within the draft. Store these references in the draft index without adding identity fields to scene notes. When a scene at the recorded path rejoins the manuscript, its markers return to the reading order. A replacement at that same path also inherits the markers because both notes resolve to the same Longform reference. A scene at a different path requires explicit reattachment even if it has the same title.

When the destination already has a marker for the stream, the writer reviews both entries and saves one combined marker. Canceling preserves both entries.
