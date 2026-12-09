/** German UI strings — the `write` area (mirrors ../en/write.ts). */
import type { Catalog } from "../types";

export const write: Catalog = {
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "Neue Fassung von „{title}“",
  "drafts.new.intro": "Kopiert das Manuskript und die gesamte Planung, damit du die Kopie frei überarbeiten kannst. Das Original bleibt unberührt.",
  "drafts.new.name": "Name der neuen Fassung",
  "drafts.new.namePlaceholder": "Lektoratsdurchgang",
  "drafts.new.currentName": "Name für die aktuelle Fassung",
  "drafts.new.currentNameDesc": "Dein bisheriges Manuskript wird zu einer benannten Fassung.",
  "drafts.new.create": "Fassung erstellen",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "Projekt umbenennen",
  "view.renameProject.allDrafts": "Benennt alle {count} Fassungen von „{title}“ um.",
  "view.renameProject.oneDraft": "Aktualisiert den Titel überall, wo Inkswell ihn speichert.",
  "view.renameProject.title": "Titel",
  "view.renameProject.renameFiles": "Auch Ordner und Notizen umbenennen",
  "view.renameProject.renameFilesDesc": "Verschiebt Projektordner, Indexnotiz und Planungsnotiz passend zum neuen Titel. Szenen, Codex-Einträge und das Cover funktionieren in jedem Fall weiter.",
  "view.renameProject.willMove.one": "{count} Element wird verschoben.",
  "view.renameProject.willMove.other": "{count} Elemente werden verschoben.",
  "view.renameProject.willMoveTo.one": "{count} Element wird verschoben → {path}.",
  "view.renameProject.willMoveTo.other": "{count} Elemente werden verschoben → {path}.",
  "view.renameProject.noMoves": "Es werden keine Dateien verschoben – nur der Titel ändert sich.",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "Start",
  "nav.home.phone": "Szenen",
  "nav.plan": "Planen",
  "nav.tab.overview": "Überblick",
  "nav.tab.beats": "Beats",
  "nav.tab.structure": "Struktur",
  "nav.revise": "Überarbeiten",
  "nav.tab.audit": "Prüfung",
  "nav.tab.revisionLog": "Protokoll",
  "nav.tab.analysis": "Analyse",
  "nav.publish": "Publizieren",
  "nav.tab.compile": "Kompilieren",
  "nav.tab.checklist": "Checkliste",
  "nav.tab.launch": "Launch",
  "nav.codex": "Codex",
  "nav.track": "Fortschritt",
  "nav.search": "Suche",
  "nav.customize": "Anpassen",
  "nav.help": "Hilfe",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "Noch kein Projekt",
  "view.header.project": "Projekt",
  "view.header.allProjects": "Alle Projekte",
  "view.header.standalone": "Einzeltitel",
  "view.header.archived": "Archiviert",
  "view.header.draft": "Fassung",
  "view.header.actions": "Projektaktionen",
  "view.actions.renameProject": "Projekt umbenennen",
  "view.actions.exportBible": "Story-Bibel exportieren …",
  "view.actions.unarchive": "Projekt aus dem Archiv holen",
  "view.actions.archive": "Projekt archivieren",
  "view.actions.newDraft": "Neue Fassung",
  "view.actions.renameDraft": "Fassung umbenennen",
  "view.actions.deleteDraft": "Fassung löschen",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "Nach oben",
  "view.rail.moveDown": "Nach unten",
  "view.rail.reset": "Reihenfolge der Leiste zurücksetzen",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "Diese Ansicht",
  "view.redirect.fullLayoutOn": "Volles Layout an – unter Einstellungen → Layout zurückschalten.",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "Mehr",
  "phone.more.captureIdea": "Idee notieren",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words} W. · {time}",
  "view.statusBar.sprintLabel": "Sprint: {words} Wörter, noch {time}",
  "view.statusBar.challengeLabel": "Challenge: heute {today} von {needed} nötigen Wörtern; insgesamt {written} von {target} (Klick für Statistik)",
  "view.statusBar.todayLabel": "Inkswell: heute geschriebene Wörter (Klick für Statistik)",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "Diese Fassung",
  "search.scope.story": "Ganze Geschichte",
  "search.scope.series": "Ganze Reihe",
  "search.scope.vault": "Ganzer Tresor",
  "search.empty.noProject": "Noch kein Projekt mit mehreren Szenen zum Durchsuchen.",
  "search.query.placeholder.one": "{count} Szene durchsuchen …",
  "search.query.placeholder.other": "{count} Szenen durchsuchen …",
  "search.replace.placeholder": "Ersetzen durch … (leer lassen zum Löschen)",
  "search.replace.button": "Alle ersetzen …",
  "search.option.matchCase": "Groß-/Kleinschreibung",
  "search.option.wholeWord": "Ganzes Wort",
  "search.option.includeArchived": "Archivierte einbeziehen",
  "search.filter.status": "Status",
  "search.filter.pov": "POV",
  "search.filter.chapter": "Kapitel",
  "search.filter.plotline": "Handlungsstrang",
  "search.filter.character": "Figur",
  "search.filter.any": "Alle",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "Tippe, um dein Manuskript zu durchsuchen, oder setze einen Filter, um passende Szenen aufzulisten.",
  "search.empty.noMatches": "Keine Treffer.",
  "search.summary.matches": "{matches} in {scenes}",
  "search.summary.matchCount.one": "{count} Treffer",
  "search.summary.matchCount.other": "{count} Treffer",
  "search.summary.ofScenes.one": "{shown} von {count} Szene",
  "search.summary.ofScenes.other": "{shown} von {count} Szenen",
  "search.summary.filtered.one": "{count} Szene entspricht den Filtern",
  "search.summary.filtered.other": "{count} Szenen entsprechen den Filtern",
  "search.summary.capped": "{summary} – die ersten {cap} werden angezeigt; verfeinere deine Suche.",
  "search.result.archived": "archiviert",
  "search.result.synopsis": "Synopsis",
  "search.result.line": "Z. {line}",
  "search.result.synopsisNotice": "Dieser Treffer steht in der Synopsis der Szene, nicht im Manuskripttext.",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "{replaced} in {count} Szene ersetzt",
  "search.replace.done.other": "{replaced} in {count} Szenen ersetzt",
  "search.replace.skipped": "{count} übersprungen",
  "search.replace.failed": "{count} fehlgeschlagen",
  "search.confirm.cta": "Alle ersetzen",
  "search.confirm.heading": "In mehreren Szenen ersetzen",
  "search.confirm.summary": "{occurrences} in {scenes} ersetzen.",
  "search.confirm.occurrences.one": "{count} Vorkommen",
  "search.confirm.occurrences.other": "{count} Vorkommen",
  "search.confirm.find": "Suchen: „{find}“",
  "search.confirm.replace": "Ersetzen: „{replace}“",
  "search.confirm.replaceDelete": "Ersetzen: (löschen)",
  "search.confirm.scopeNote": "Gilt nur für den Szenentext (nie für das Frontmatter). Dateiübergreifend lässt sich das nicht rückgängig machen.",
  "search.confirm.ack.series": "Mir ist klar, dass dies {count} Szenen in der ganzen Reihe ändert.",
  "search.confirm.ack.vault": "Mir ist klar, dass dies {count} Szenen im ganzen Tresor ändert.",
  "search.confirm.tick.series": "Setze das Bestätigungshäkchen, um in der ganzen Reihe zu ersetzen.",
  "search.confirm.tick.vault": "Setze das Bestätigungshäkchen, um im ganzen Tresor zu ersetzen.",


  "write.marker.pickerPlaceholder": "To-do-Markierung einfügen …",

  "write.codex.alreadyLink": "Das ist bereits ein Link.",
  "write.codex.createFailed": "Eintrag ({category}) konnte nicht erstellt werden.",
  "write.codex.aliasFailed": "Der Alias konnte nicht hinzugefügt werden.",
  "write.codex.editorChanged": "„{name}“ erstellt, aber der Editor hat sich geändert – Link nicht eingefügt.",

  "write.prompt.button": "Impuls",

  "write.nextUp.label": "Als Nächstes:",
  "write.nextUp.placeholder": "Hinterlass dir eine Notiz für die nächste Sitzung …",
  "write.nextUp.saveFailed": "Die Notiz „Als Nächstes“ konnte nicht gespeichert werden.",

};
