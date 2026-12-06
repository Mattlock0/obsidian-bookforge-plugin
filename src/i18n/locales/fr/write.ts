/** French UI strings — the `write` area (mirrors ../en/write.ts). */
import type { Catalog } from "../types";

export const write: Catalog = {
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "Nouvelle version de « {title} »",
  "drafts.new.intro": "Copie le manuscrit et toute la planification pour que vous puissiez réviser la copie librement. L’original reste intact.",
  "drafts.new.name": "Nom de la nouvelle version",
  "drafts.new.namePlaceholder": "Passe éditoriale",
  "drafts.new.currentName": "Nom de la version actuelle",
  "drafts.new.currentNameDesc": "Votre manuscrit existant devient une version nommée.",
  "drafts.new.create": "Créer la version",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "Renommer le projet",
  "view.renameProject.allDrafts": "Renomme les {count} versions de « {title} ».",
  "view.renameProject.oneDraft": "Met à jour le titre partout où Inkswell l’enregistre.",
  "view.renameProject.title": "Titre",
  "view.renameProject.renameFiles": "Renommer aussi le dossier et les notes",
  "view.renameProject.renameFilesDesc": "Déplace le dossier du projet, la note d’index et la note de planification pour suivre le nouveau titre. Les scènes, les fiches du codex et la couverture fonctionnent dans les deux cas.",
  "view.renameProject.willMove.one": "{count} élément sera déplacé.",
  "view.renameProject.willMove.other": "{count} éléments seront déplacés.",
  "view.renameProject.willMoveTo.one": "{count} élément sera déplacé → {path}.",
  "view.renameProject.willMoveTo.other": "{count} éléments seront déplacés → {path}.",
  "view.renameProject.noMoves": "Aucun fichier ne bouge — seul le titre change.",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "Accueil",
  "nav.home.phone": "Scènes",
  "nav.plan": "Planifier",
  "nav.tab.overview": "Vue d’ensemble",
  "nav.tab.beats": "Temps forts",
  "nav.tab.structure": "Structure",
  "nav.revise": "Réviser",
  "nav.tab.audit": "Audit",
  "nav.tab.revisionLog": "Journal de révision",
  "nav.tab.analysis": "Analyse",
  "nav.publish": "Publier",
  "nav.tab.compile": "Compiler",
  "nav.tab.checklist": "Liste de contrôle",
  "nav.tab.launch": "Lancement",
  "nav.codex": "Codex",
  "nav.track": "Suivi",
  "nav.search": "Rechercher",
  "nav.customize": "Personnaliser",
  "nav.help": "Aide",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "Aucun projet pour l’instant",
  "view.header.project": "Projet",
  "view.header.allProjects": "Tous les projets",
  "view.header.standalone": "Indépendants",
  "view.header.archived": "Archivés",
  "view.header.draft": "Version",
  "view.header.actions": "Actions du projet",
  "view.actions.renameProject": "Renommer le projet",
  "view.actions.exportBible": "Exporter la bible de l’histoire…",
  "view.actions.unarchive": "Désarchiver le projet",
  "view.actions.archive": "Archiver le projet",
  "view.actions.newDraft": "Nouvelle version",
  "view.actions.renameDraft": "Renommer la version",
  "view.actions.deleteDraft": "Supprimer la version",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "Monter",
  "view.rail.moveDown": "Descendre",
  "view.rail.reset": "Rétablir l’ordre de la barre",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "Cette vue",
  "view.redirect.fullLayoutOn": "Disposition complète activée — revenez en arrière dans Paramètres → Disposition.",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "Plus",
  "phone.more.captureIdea": "Noter une idée",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words} mots · {time}",
  "view.statusBar.sprintLabel": "Sprint : {words} mots, encore {time}",
  "view.statusBar.challengeLabel": "Défi : {today} mots sur les {needed} nécessaires aujourd’hui ; {written} sur {target} au total (cliquez pour les statistiques)",
  "view.statusBar.todayLabel": "Inkswell : mots écrits aujourd’hui (cliquez pour les statistiques)",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "Cette version",
  "search.scope.story": "Toute l’histoire",
  "search.scope.series": "Toute la série",
  "search.scope.vault": "Tout le coffre",
  "search.empty.noProject": "Pas encore de projet en plusieurs scènes à parcourir.",
  "search.query.placeholder.one": "Rechercher dans {count} scène…",
  "search.query.placeholder.other": "Rechercher dans {count} scènes…",
  "search.replace.placeholder": "Remplacer par… (laisser vide pour supprimer)",
  "search.replace.button": "Tout remplacer…",
  "search.option.matchCase": "Respecter la casse",
  "search.option.wholeWord": "Mot entier",
  "search.option.includeArchived": "Inclure les archivés",
  "search.filter.status": "Statut",
  "search.filter.pov": "PDV",
  "search.filter.chapter": "Chapitre",
  "search.filter.plotline": "Intrigue",
  "search.filter.character": "Personnage",
  "search.filter.any": "Tous",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "Tapez pour chercher dans votre manuscrit, ou choisissez un filtre pour lister les scènes correspondantes.",
  "search.empty.noMatches": "Aucun résultat.",
  "search.summary.matches": "{matches} dans {scenes}",
  "search.summary.matchCount.one": "{count} résultat",
  "search.summary.matchCount.other": "{count} résultats",
  "search.summary.ofScenes.one": "{shown} sur {count} scène",
  "search.summary.ofScenes.other": "{shown} sur {count} scènes",
  "search.summary.filtered.one": "{count} scène correspond aux filtres",
  "search.summary.filtered.other": "{count} scènes correspondent aux filtres",
  "search.summary.capped": "{summary} — seuls les {cap} premiers sont affichés ; affinez votre recherche.",
  "search.result.archived": "archivée",
  "search.result.synopsis": "synopsis",
  "search.result.line": "L{line}",
  "search.result.synopsisNotice": "Ce résultat se trouve dans le synopsis de la scène, pas dans le corps du manuscrit.",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "Occurrences remplacées : {replaced}, dans {count} scène",
  "search.replace.done.other": "Occurrences remplacées : {replaced}, dans {count} scènes",
  "search.replace.skipped": "Ignorées : {count}",
  "search.replace.failed": "Échecs : {count}",
  "search.confirm.cta": "Tout remplacer",
  "search.confirm.heading": "Remplacer dans plusieurs scènes",
  "search.confirm.summary": "Remplacer {occurrences} dans {scenes}.",
  "search.confirm.occurrences.one": "{count} occurrence",
  "search.confirm.occurrences.other": "{count} occurrences",
  "search.confirm.find": "Rechercher : « {find} »",
  "search.confirm.replace": "Remplacer par : « {replace} »",
  "search.confirm.replaceDelete": "Remplacer par : (supprimer)",
  "search.confirm.scopeNote": "S’applique uniquement au texte des scènes (jamais au frontmatter). Impossible d’annuler sur plusieurs fichiers.",
  "search.confirm.ack.series": "Je comprends que cela modifie {count} scènes dans toute la série.",
  "search.confirm.ack.vault": "Je comprends que cela modifie {count} scènes dans tout le coffre.",
  "search.confirm.tick.series": "Cochez la case de confirmation pour remplacer dans toute la série.",
  "search.confirm.tick.vault": "Cochez la case de confirmation pour remplacer dans tout le coffre.",


  "write.marker.pickerPlaceholder": "Insérer un marqueur de tâche…",

  "write.codex.alreadyLink": "C’est déjà un lien.",
  "write.codex.createFailed": "Impossible de créer la fiche ({category}).",
  "write.codex.aliasFailed": "Impossible d’ajouter l’alias.",
  "write.codex.editorChanged": "Fiche « {name} » créée, mais l’éditeur a changé — lien non inséré.",

  "write.prompt.button": "Amorce",

  "write.nextUp.label": "À suivre :",
  "write.nextUp.placeholder": "Laissez-vous une note pour la prochaine séance…",
  "write.nextUp.saveFailed": "Impossible d’enregistrer la note « À suivre ».",

};
