/** Spanish UI strings — the `write` area (mirrors ../en/write.ts). */
import type { Catalog } from "../types";

export const write: Catalog = {
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "Nuevo borrador de «{title}»",
  "drafts.new.intro": "Copia el manuscrito y toda la planificación para que puedas revisar la copia con libertad. El original no se toca.",
  "drafts.new.name": "Nombre del nuevo borrador",
  "drafts.new.namePlaceholder": "Pasada de edición",
  "drafts.new.currentName": "Nombre del borrador actual",
  "drafts.new.currentNameDesc": "Tu manuscrito actual pasa a ser un borrador con nombre.",
  "drafts.new.create": "Crear borrador",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "Cambiar nombre del proyecto",
  "view.renameProject.allDrafts": "Cambia el nombre de los {count} borradores de «{title}».",
  "view.renameProject.oneDraft": "Actualiza el título en todos los lugares donde Inkswell lo guarda.",
  "view.renameProject.title": "Título",
  "view.renameProject.renameFiles": "Cambiar también el nombre de la carpeta y las notas",
  "view.renameProject.renameFilesDesc": "Mueve la carpeta del proyecto, la nota índice y la nota de planificación para que coincidan con el nuevo título. Las escenas, las entradas del códice y la portada siguen funcionando en cualquier caso.",
  "view.renameProject.willMove.one": "Se moverá {count} elemento.",
  "view.renameProject.willMove.other": "Se moverán {count} elementos.",
  "view.renameProject.willMoveTo.one": "Se moverá {count} elemento → {path}.",
  "view.renameProject.willMoveTo.other": "Se moverán {count} elementos → {path}.",
  "view.renameProject.noMoves": "No se mueve ningún archivo; solo cambia el título.",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "Inicio",
  "nav.home.phone": "Escenas",
  "nav.plan": "Planificar",
  "nav.tab.overview": "Resumen",
  "nav.tab.beats": "Beats",
  "nav.tab.structure": "Estructura",
  "nav.revise": "Revisar",
  "nav.tab.audit": "Auditoría",
  "nav.tab.revisionLog": "Registro de revisiones",
  "nav.tab.analysis": "Análisis",
  "nav.publish": "Publicar",
  "nav.tab.compile": "Compilar",
  "nav.tab.checklist": "Lista",
  "nav.tab.launch": "Lanzamiento",
  "nav.codex": "Códice",
  "nav.track": "Progreso",
  "nav.search": "Buscar",
  "nav.customize": "Personalizar",
  "nav.help": "Ayuda",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "Aún no hay proyectos",
  "view.header.project": "Proyecto",
  "view.header.allProjects": "Todos los proyectos",
  "view.header.standalone": "Independiente",
  "view.header.archived": "Archivado",
  "view.header.draft": "Borrador",
  "view.header.actions": "Acciones del proyecto",
  "view.actions.renameProject": "Cambiar nombre del proyecto",
  "view.actions.exportBible": "Exportar la biblia de la historia…",
  "view.actions.unarchive": "Desarchivar el proyecto",
  "view.actions.archive": "Archivar el proyecto",
  "view.actions.newDraft": "Nuevo borrador",
  "view.actions.renameDraft": "Cambiar nombre del borrador",
  "view.actions.deleteDraft": "Eliminar borrador",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "Subir",
  "view.rail.moveDown": "Bajar",
  "view.rail.reset": "Restablecer el orden de la barra",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "Esta vista",
  "view.redirect.fullLayoutOn": "Diseño completo activado; puedes volver atrás en Configuración → Diseño.",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "Más",
  "phone.more.captureIdea": "Capturar idea",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words} p · {time}",
  "view.statusBar.sprintLabel": "Sprint: {words} palabras, quedan {time}",
  "view.statusBar.challengeLabel": "Reto: {today} de {needed} palabras necesarias hoy; {written} de {target} en total (clic para ver estadísticas)",
  "view.statusBar.todayLabel": "Inkswell: palabras escritas hoy (clic para ver estadísticas)",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "Este borrador",
  "search.scope.story": "Toda la historia",
  "search.scope.series": "Toda la serie",
  "search.scope.vault": "Toda la bóveda",
  "search.empty.noProject": "Aún no hay ningún proyecto de varias escenas en el que buscar.",
  "search.query.placeholder.one": "Buscar en {count} escena…",
  "search.query.placeholder.other": "Buscar en {count} escenas…",
  "search.replace.placeholder": "Reemplazar por… (vacío para borrar)",
  "search.replace.button": "Reemplazar todo…",
  "search.option.matchCase": "Distinguir mayúsculas",
  "search.option.wholeWord": "Palabra completa",
  "search.option.includeArchived": "Incluir archivados",
  "search.filter.status": "Estado",
  "search.filter.pov": "POV",
  "search.filter.chapter": "Capítulo",
  "search.filter.plotline": "Trama",
  "search.filter.character": "Personaje",
  "search.filter.any": "Cualquiera",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "Escribe para buscar en tu manuscrito, o aplica un filtro para ver las escenas que coinciden.",
  "search.empty.noMatches": "No hay coincidencias.",
  "search.summary.matches": "{matches} en {scenes}",
  "search.summary.matchCount.one": "{count} coincidencia",
  "search.summary.matchCount.other": "{count} coincidencias",
  "search.summary.ofScenes.one": "{shown} de {count} escena",
  "search.summary.ofScenes.other": "{shown} de {count} escenas",
  "search.summary.filtered.one": "{count} escena coincide con los filtros",
  "search.summary.filtered.other": "{count} escenas coinciden con los filtros",
  "search.summary.capped": "{summary}; se muestran las primeras {cap}. Afina la búsqueda.",
  "search.result.archived": "archivado",
  "search.result.synopsis": "sinopsis",
  "search.result.line": "L{line}",
  "search.result.synopsisNotice": "Esa coincidencia está en la sinopsis de la escena, no en el cuerpo del manuscrito.",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "Reemplazos hechos: {replaced} en {count} escena",
  "search.replace.done.other": "Reemplazos hechos: {replaced} en {count} escenas",
  "search.replace.skipped": "{count} omitidas",
  "search.replace.failed": "{count} con error",
  "search.confirm.cta": "Reemplazar todo",
  "search.confirm.heading": "Reemplazar en varias escenas",
  "search.confirm.summary": "Reemplazar {occurrences} en {scenes}.",
  "search.confirm.occurrences.one": "{count} aparición",
  "search.confirm.occurrences.other": "{count} apariciones",
  "search.confirm.find": "Buscar: «{find}»",
  "search.confirm.replace": "Reemplazar: «{replace}»",
  "search.confirm.replaceDelete": "Reemplazar: (borrar)",
  "search.confirm.scopeNote": "Solo afecta a la prosa de las escenas (nunca al frontmatter). No se puede deshacer en varios archivos a la vez.",
  "search.confirm.ack.series": "Entiendo que esto edita {count} escenas de toda la serie.",
  "search.confirm.ack.vault": "Entiendo que esto edita {count} escenas de toda la bóveda.",
  "search.confirm.tick.series": "Marca la casilla de confirmación para reemplazar en toda la serie.",
  "search.confirm.tick.vault": "Marca la casilla de confirmación para reemplazar en toda la bóveda.",


  "write.marker.pickerPlaceholder": "Insertar un marcador de tarea…",

  "write.codex.alreadyLink": "Eso ya es un enlace.",
  "write.codex.createFailed": "No se pudo crear la entrada ({category}).",
  "write.codex.aliasFailed": "No se pudo añadir el alias.",
  "write.codex.editorChanged": "Se creó «{name}», pero el editor cambió; no se insertó el enlace.",

  "write.prompt.button": "Propuesta",

  "write.nextUp.label": "Lo siguiente:",
  "write.nextUp.placeholder": "Déjate una nota para la próxima sesión…",
  "write.nextUp.saveFailed": "No se pudo guardar la nota «Lo siguiente».",

};
