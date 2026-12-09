/** Brazilian Portuguese UI strings — the `write` area (mirrors ../en/write.ts). */
import type { Catalog } from "../types";

export const write: Catalog = {
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "Nova versão de “{title}”",
  "drafts.new.intro": "Copia o manuscrito e todo o planejamento para que você possa revisar a cópia à vontade. O original não é alterado.",
  "drafts.new.name": "Nome da nova versão",
  "drafts.new.namePlaceholder": "Revisão do editor",
  "drafts.new.currentName": "Nome da versão atual",
  "drafts.new.currentNameDesc": "Seu manuscrito atual passa a ser uma versão com nome.",
  "drafts.new.create": "Criar versão",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "Renomear projeto",
  "view.renameProject.allDrafts": "Renomeia todas as {count} versões de “{title}”.",
  "view.renameProject.oneDraft": "Atualiza o título em todos os lugares onde o Inkswell o registra.",
  "view.renameProject.title": "Título",
  "view.renameProject.renameFiles": "Renomear também a pasta e as notas",
  "view.renameProject.renameFilesDesc": "Move a pasta do projeto, a nota de índice e a nota de planejamento para combinar com o novo título. Cenas, verbetes do Codex e a capa continuam funcionando de qualquer forma.",
  "view.renameProject.willMove.one": "{count} item será movido.",
  "view.renameProject.willMove.other": "{count} itens serão movidos.",
  "view.renameProject.willMoveTo.one": "{count} item será movido → {path}.",
  "view.renameProject.willMoveTo.other": "{count} itens serão movidos → {path}.",
  "view.renameProject.noMoves": "Nenhum arquivo é movido — só o título muda.",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "Início",
  "nav.home.phone": "Cenas",
  "nav.plan": "Planejar",
  "nav.tab.overview": "Visão geral",
  "nav.tab.beats": "Beats",
  "nav.tab.structure": "Estrutura",
  "nav.revise": "Revisar",
  "nav.tab.audit": "Auditoria",
  "nav.tab.revisionLog": "Registro de revisões",
  "nav.tab.analysis": "Análise",
  "nav.publish": "Publicar",
  "nav.tab.compile": "Compilar",
  "nav.tab.checklist": "Checklist",
  "nav.tab.launch": "Lançamento",
  "nav.codex": "Codex",
  "nav.track": "Acompanhar",
  "nav.search": "Buscar",
  "nav.customize": "Personalizar",
  "nav.help": "Ajuda",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "Nenhum projeto ainda",
  "view.header.project": "Projeto",
  "view.header.allProjects": "Todos os projetos",
  "view.header.standalone": "Avulsos",
  "view.header.archived": "Arquivados",
  "view.header.draft": "Versão",
  "view.header.actions": "Ações do projeto",
  "view.actions.renameProject": "Renomear projeto",
  "view.actions.exportBible": "Exportar bíblia da história…",
  "view.actions.unarchive": "Desarquivar projeto",
  "view.actions.archive": "Arquivar projeto",
  "view.actions.newDraft": "Nova versão",
  "view.actions.renameDraft": "Renomear versão",
  "view.actions.deleteDraft": "Excluir versão",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "Mover para cima",
  "view.rail.moveDown": "Mover para baixo",
  "view.rail.reset": "Redefinir a ordem da barra",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "Esta visualização",
  "view.redirect.fullLayoutOn": "Layout completo ativado — volte atrás em Configurações → Layout.",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "Mais",
  "phone.more.captureIdea": "Capturar ideia",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words} pal. · {time}",
  "view.statusBar.sprintLabel": "Sprint: {words} palavras, faltam {time}",
  "view.statusBar.challengeLabel": "Desafio: {today} de {needed} palavras necessárias hoje; {written} de {target} no total (clique para ver as estatísticas)",
  "view.statusBar.todayLabel": "Inkswell: palavras escritas hoje (clique para ver as estatísticas)",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "Esta versão",
  "search.scope.story": "A história toda",
  "search.scope.series": "A série toda",
  "search.scope.vault": "O cofre todo",
  "search.empty.noProject": "Ainda não há projeto com várias cenas para buscar.",
  "search.query.placeholder.one": "Buscar em {count} cena…",
  "search.query.placeholder.other": "Buscar em {count} cenas…",
  "search.replace.placeholder": "Substituir por… (deixe vazio para apagar)",
  "search.replace.button": "Substituir tudo…",
  "search.option.matchCase": "Diferenciar maiúsculas",
  "search.option.wholeWord": "Palavra inteira",
  "search.option.includeArchived": "Incluir arquivados",
  "search.filter.status": "Status",
  "search.filter.pov": "POV",
  "search.filter.chapter": "Capítulo",
  "search.filter.plotline": "Linha de enredo",
  "search.filter.character": "Personagem",
  "search.filter.any": "Qualquer",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "Digite para buscar no seu manuscrito, ou defina um filtro para listar as cenas correspondentes.",
  "search.empty.noMatches": "Nenhum resultado.",
  "search.summary.matches": "{matches} em {scenes}",
  "search.summary.matchCount.one": "{count} resultado",
  "search.summary.matchCount.other": "{count} resultados",
  "search.summary.ofScenes.one": "{shown} de {count} cena",
  "search.summary.ofScenes.other": "{shown} de {count} cenas",
  "search.summary.filtered.one": "{count} cena corresponde aos filtros",
  "search.summary.filtered.other": "{count} cenas correspondem aos filtros",
  "search.summary.capped": "{summary} — mostrando os primeiros {cap}; refine a busca.",
  "search.result.archived": "arquivado",
  "search.result.synopsis": "sinopse",
  "search.result.line": "L{line}",
  "search.result.synopsisNotice": "Esse resultado está na sinopse da cena, não no texto do manuscrito.",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "Substituições: {replaced} em {count} cena",
  "search.replace.done.other": "Substituições: {replaced} em {count} cenas",
  "search.replace.skipped": "{count} ignorada(s)",
  "search.replace.failed": "{count} com falha",
  "search.confirm.cta": "Substituir tudo",
  "search.confirm.heading": "Substituir em várias cenas",
  "search.confirm.summary": "Substituir {occurrences} em {scenes}.",
  "search.confirm.occurrences.one": "{count} ocorrência",
  "search.confirm.occurrences.other": "{count} ocorrências",
  "search.confirm.find": "Localizar: “{find}”",
  "search.confirm.replace": "Substituir por: “{replace}”",
  "search.confirm.replaceDelete": "Substituir por: (apagar)",
  "search.confirm.scopeNote": "Vale só para a prosa das cenas (nunca o frontmatter). Isso não pode ser desfeito entre arquivos.",
  "search.confirm.ack.series": "Entendo que isto edita {count} cenas da série inteira.",
  "search.confirm.ack.vault": "Entendo que isto edita {count} cenas do cofre inteiro.",
  "search.confirm.tick.series": "Marque a caixa de confirmação para substituir na série inteira.",
  "search.confirm.tick.vault": "Marque a caixa de confirmação para substituir no cofre inteiro.",


  "write.marker.pickerPlaceholder": "Inserir um marcador de pendência…",

  "write.codex.alreadyLink": "Isso já é um link.",
  "write.codex.createFailed": "Não foi possível criar: {category}.",
  "write.codex.aliasFailed": "Não foi possível adicionar o apelido.",
  "write.codex.editorChanged": "“{name}” foi criado, mas o editor mudou — o link não foi inserido.",

  "write.prompt.button": "Prompt",

  "write.nextUp.label": "Próxima sessão:",
  "write.nextUp.placeholder": "Deixe um recado para a próxima sessão…",
  "write.nextUp.saveFailed": "Não foi possível salvar a nota de próxima sessão.",

};
