/** English UI strings — Manuscript actions, search, and navigation. See ./index.ts for the rules. */
export const write = {
  "search.replace.saveFailed": "Could not save the open scenes before replacing text.",
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "New draft of \"{title}\"",
  "drafts.new.intro": "Copies the manuscript and all planning so you can revise the copy freely. The original is untouched.",
  "drafts.new.name": "New draft name",
  "drafts.new.namePlaceholder": "Editor pass",
  "drafts.new.currentName": "Name for the current draft",
  "drafts.new.currentNameDesc": "Your existing manuscript becomes a named draft.",
  "drafts.new.create": "Create draft",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "Rename project",
  "view.renameProject.allDrafts": "Renames all {count} drafts of \"{title}\".",
  "view.renameProject.oneDraft": "Updates the title everywhere Inkswell records it.",
  "view.renameProject.title": "Title",
  "view.renameProject.renameFiles": "Also rename the folder and notes",
  "view.renameProject.renameFilesDesc": "Moves the project folder, index note, and planning note to match the new title. Scenes, codex entries, and the cover keep working either way.",
  "view.renameProject.willMove.one": "Will move {count} item.",
  "view.renameProject.willMove.other": "Will move {count} items.",
  "view.renameProject.willMoveTo.one": "Will move {count} item → {path}.",
  "view.renameProject.willMoveTo.other": "Will move {count} items → {path}.",
  "view.renameProject.noMoves": "No files move — only the title changes.",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "Home",
  "nav.home.phone": "Scenes",
  "nav.plan": "Plan",
  "nav.tab.overview": "Overview",
  "nav.tab.beats": "Beats",
  "nav.tab.structure": "Structure",
  "nav.revise": "Revise",
  "nav.tab.audit": "Audit",
  "nav.tab.revisionLog": "Revision log",
  "nav.tab.analysis": "Analysis",
  "nav.publish": "Publish",
  "nav.tab.compile": "Compile",
  "nav.tab.checklist": "Checklist",
  "nav.tab.launch": "Launch",
  "nav.codex": "Codex",
  "nav.track": "Track",
  "nav.search": "Search",
  "nav.customize": "Customize",
  "nav.help": "Help",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "No project yet",
  "view.header.project": "Project",
  "view.header.allProjects": "All projects",
  "view.header.standalone": "Standalone",
  "view.header.archived": "Archived",
  "view.header.draft": "Draft",
  "view.header.actions": "Project actions",
  "view.actions.renameProject": "Rename project",
  "view.actions.exportBible": "Export story bible…",
  "view.actions.unarchive": "Unarchive project",
  "view.actions.archive": "Archive project",
  "view.actions.newDraft": "New draft",
  "view.actions.renameDraft": "Rename draft",
  "view.actions.deleteDraft": "Delete draft",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "Move up",
  "view.rail.moveDown": "Move down",
  "view.rail.reset": "Reset rail order",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "This view",
  "view.redirect.fullLayoutOn": "Full layout on — switch back under Settings → Layout.",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "More",
  "phone.more.captureIdea": "Capture idea",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words}w · {time}",
  "view.statusBar.sprintLabel": "Sprint: {words} words, {time} left",
  "view.statusBar.challengeLabel": "Challenge: {today} of {needed} words needed today; {written} of {target} total (click for stats)",
  "view.statusBar.todayLabel": "Inkswell: words written today (click for stats)",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "This draft",
  "search.scope.story": "Whole story",
  "search.scope.series": "Whole series",
  "search.scope.vault": "Whole vault",
  "search.empty.noProject": "No multi-scene project to search yet.",
  "search.query.placeholder.one": "Search {count} scene…",
  "search.query.placeholder.other": "Search {count} scenes…",
  "search.replace.placeholder": "Replace with… (leave empty to delete)",
  "search.replace.button": "Replace all…",
  "search.option.matchCase": "Match case",
  "search.option.wholeWord": "Whole word",
  "search.option.includeArchived": "Include archived",
  "search.filter.status": "Status",
  "search.filter.pov": "POV",
  "search.filter.chapter": "Chapter",
  "search.filter.plotline": "Plotline",
  "search.filter.character": "Character",
  "search.filter.any": "Any",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "Type to search your manuscript, or set a filter to list matching scenes.",
  "search.empty.noMatches": "No matches.",
  "search.summary.matches": "{matches} in {scenes}",
  "search.summary.matchCount.one": "{count} match",
  "search.summary.matchCount.other": "{count} matches",
  "search.summary.ofScenes.one": "{shown} of {count} scene",
  "search.summary.ofScenes.other": "{shown} of {count} scenes",
  "search.summary.filtered.one": "{count} scene matches the filters",
  "search.summary.filtered.other": "{count} scenes match the filters",
  "search.summary.capped": "{summary} — showing the first {cap}; refine your query.",
  "search.result.archived": "archived",
  "search.result.synopsis": "synopsis",
  "search.result.line": "L{line}",
  "search.result.synopsisNotice": "That match is in the scene’s synopsis, not the manuscript body.",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "Replaced {replaced} in {count} scene",
  "search.replace.done.other": "Replaced {replaced} in {count} scenes",
  "search.replace.skipped": "{count} skipped",
  "search.replace.failed": "{count} failed",
  "search.confirm.cta": "Replace all",
  "search.confirm.heading": "Replace across scenes",
  "search.confirm.summary": "Replace {occurrences} in {scenes}.",
  "search.confirm.occurrences.one": "{count} occurrence",
  "search.confirm.occurrences.other": "{count} occurrences",
  "search.confirm.find": "Find: “{find}”",
  "search.confirm.replace": "Replace: “{replace}”",
  "search.confirm.replaceDelete": "Replace: (delete)",
  "search.confirm.scopeNote": "Applies to scene prose only (never frontmatter). This can't be undone across files.",
  "search.confirm.ack.series": "I understand this edits {count} scenes across the whole series.",
  "search.confirm.ack.vault": "I understand this edits {count} scenes across the whole vault.",
  "search.confirm.tick.series": "Tick the confirmation box to run a whole-series replace.",
  "search.confirm.tick.vault": "Tick the confirmation box to run a whole-vault replace.",


  "write.marker.pickerPlaceholder": "Insert a to-do marker…",

  "write.codex.alreadyLink": "That's already a link.",
  "write.codex.createFailed": "Couldn't create the {category}.",
  "write.codex.aliasFailed": "Couldn't add the alias.",
  "write.codex.editorChanged": "Created “{name}”, but the editor changed — link not inserted.",

  "write.prompt.button": "Prompt",

  "write.nextUp.label": "Next up:",
  "write.nextUp.placeholder": "Leave yourself a note for next session…",
  "write.nextUp.saveFailed": "Couldn't save the next-up note.",

} as const;
