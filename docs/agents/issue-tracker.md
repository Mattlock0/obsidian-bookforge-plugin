# Issue tracker

Use GitHub Issues in `Mattlock0/obsidian-bookforge-plugin`.

- Publish tickets with `gh issue create --repo Mattlock0/obsidian-bookforge-plugin --title "…" --body-file <file>`.
- Fetch a ticket with `gh issue view <number> --json number,title,body,labels,comments`. Use `gh issue list` to find tickets and filter by label or state.
- Use GitHub sub-issues for parent-child relationships and native issue dependencies for blockers. Where those features are unavailable, record `Part of #<parent>` or `Blocked by: #<number>` in the child body. A ticket is ready to start when every blocker is closed.
- Use `gh issue edit` to change labels or assignees. Post the reason with `gh issue comment` before closing a ticket with `gh issue close`.
- For `/wayfinder`, use a `wayfinder:map` issue with child tickets labelled `wayfinder:<type>`. Claim the first open, unassigned child with no open blockers in map order. When resolving it, comment on the child, close it, and link the decision from the map.

**PRs as a request surface: no.**
