# Coding standards

## UI

- **Match the surrounding UI.** Use neighboring controls on the same surface as the reference, or the closest comparable Inkswell view. Reuse its components, CSS classes, and Obsidian theme tokens for layout, spacing, typography, and controls. Add styles only where the existing patterns cannot express the requested change.
- **Keep routine actions inline.** Place controls next to the content they affect and use the fewest steps needed to complete the task. Match the surrounding save behavior, including autosave where neighboring fields use it. Reserve separate screens, dialogs, and confirmations for actions that need them.
- **Review in Obsidian.** Name the reference and compare it with the changed surface in the scratch vault at a comparable pane width. For interaction changes, complete one affected action from start to saved result. Count any added clicks, mode switches, or saves and check whether each is needed. Report the reference and what you verified. If live verification is blocked, report the specific gap.
