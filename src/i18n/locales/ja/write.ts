/** Japanese UI strings — the `write` area (mirrors ../en/write.ts). */
import type { Catalog } from "../types";

export const write: Catalog = {
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "「{title}」の新しいドラフト",
  "drafts.new.intro": "原稿と構想をすべてコピーするので、コピーのほうを自由に推敲できます。元の原稿には手を加えません。",
  "drafts.new.name": "新しいドラフトの名前",
  "drafts.new.namePlaceholder": "編集者チェック稿",
  "drafts.new.currentName": "現在のドラフトの名前",
  "drafts.new.currentNameDesc": "既存の原稿は、名前付きのドラフトになります。",
  "drafts.new.create": "ドラフトを作成",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "プロジェクト名を変更",
  "view.renameProject.allDrafts": "「{title}」の {count} 個のドラフトすべての名前を変更します。",
  "view.renameProject.oneDraft": "Inkswell が記録しているすべての箇所でタイトルを更新します。",
  "view.renameProject.title": "タイトル",
  "view.renameProject.renameFiles": "フォルダーとノートの名前も変更",
  "view.renameProject.renameFilesDesc": "プロジェクトフォルダー、インデックスノート、構想ノートを新しいタイトルに合わせて移動します。どちらを選んでも、シーン、設定集の項目、表紙はそのまま使えます。",
  "view.renameProject.willMove.one": "{count} 件を移動します。",
  "view.renameProject.willMove.other": "{count} 件を移動します。",
  "view.renameProject.willMoveTo.one": "{count} 件を移動します → {path}",
  "view.renameProject.willMoveTo.other": "{count} 件を移動します → {path}",
  "view.renameProject.noMoves": "ファイルは移動しません。タイトルだけが変わります。",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "ホーム",
  "nav.home.phone": "シーン",
  "nav.plan": "構想",
  "nav.tab.overview": "概要",
  "nav.tab.beats": "ビート",
  "nav.tab.structure": "構成",
  "nav.revise": "推敲",
  "nav.tab.audit": "チェック",
  "nav.tab.revisionLog": "推敲ログ",
  "nav.tab.analysis": "分析",
  "nav.publish": "出版",
  "nav.tab.compile": "コンパイル",
  "nav.tab.checklist": "チェックリスト",
  "nav.tab.launch": "発売",
  "nav.codex": "設定集",
  "nav.track": "記録",
  "nav.search": "検索",
  "nav.customize": "カスタマイズ",
  "nav.help": "ヘルプ",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "プロジェクトはまだありません",
  "view.header.project": "プロジェクト",
  "view.header.allProjects": "すべてのプロジェクト",
  "view.header.standalone": "単独作品",
  "view.header.archived": "アーカイブ済み",
  "view.header.draft": "ドラフト",
  "view.header.actions": "プロジェクトの操作",
  "view.actions.renameProject": "プロジェクト名を変更",
  "view.actions.exportBible": "設定資料集を書き出す…",
  "view.actions.unarchive": "プロジェクトのアーカイブを解除",
  "view.actions.archive": "プロジェクトをアーカイブ",
  "view.actions.newDraft": "新しいドラフト",
  "view.actions.renameDraft": "ドラフト名を変更",
  "view.actions.deleteDraft": "ドラフトを削除",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "上へ移動",
  "view.rail.moveDown": "下へ移動",
  "view.rail.reset": "レールの並びをリセット",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "この表示",
  "view.redirect.fullLayoutOn": "フルレイアウトがオンです。設定 → レイアウト で元に戻せます。",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "その他",
  "phone.more.captureIdea": "アイデアをメモ",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words}語 · {time}",
  "view.statusBar.sprintLabel": "スプリント：{words}語、残り {time}",
  "view.statusBar.challengeLabel": "チャレンジ：今日必要な {needed} 語のうち {today} 語、合計 {target} 語のうち {written} 語（クリックで統計を表示）",
  "view.statusBar.todayLabel": "Inkswell：今日書いた語数（クリックで統計を表示）",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "このドラフト",
  "search.scope.story": "物語全体",
  "search.scope.series": "シリーズ全体",
  "search.scope.vault": "保管庫全体",
  "search.empty.noProject": "検索できる複数シーンのプロジェクトはまだありません。",
  "search.query.placeholder.one": "{count} シーンを検索…",
  "search.query.placeholder.other": "{count} シーンを検索…",
  "search.replace.placeholder": "置換後の文字列…（空欄にすると削除）",
  "search.replace.button": "すべて置換…",
  "search.option.matchCase": "大文字と小文字を区別",
  "search.option.wholeWord": "単語単位",
  "search.option.includeArchived": "アーカイブ済みを含める",
  "search.filter.status": "ステータス",
  "search.filter.pov": "視点",
  "search.filter.chapter": "章",
  "search.filter.plotline": "プロットライン",
  "search.filter.character": "登場人物",
  "search.filter.any": "すべて",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "入力して原稿を検索するか、フィルターを設定して該当するシーンを一覧表示します。",
  "search.empty.noMatches": "一致するものはありません。",
  "search.summary.matches": "{matches}（{scenes}）",
  "search.summary.matchCount.one": "{count} 件一致",
  "search.summary.matchCount.other": "{count} 件一致",
  "search.summary.ofScenes.one": "{count} シーン中 {shown} シーン",
  "search.summary.ofScenes.other": "{count} シーン中 {shown} シーン",
  "search.summary.filtered.one": "フィルターに一致するシーン：{count}",
  "search.summary.filtered.other": "フィルターに一致するシーン：{count}",
  "search.summary.capped": "{summary} — 最初の {cap} 件を表示しています。検索条件を絞り込んでください。",
  "search.result.archived": "アーカイブ済み",
  "search.result.synopsis": "あらすじ",
  "search.result.line": "{line}行目",
  "search.result.synopsisNotice": "この一致は原稿の本文ではなく、シーンのあらすじにあります。",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "{count} シーンで {replaced} 件を置換しました",
  "search.replace.done.other": "{count} シーンで {replaced} 件を置換しました",
  "search.replace.skipped": "{count} 件をスキップ",
  "search.replace.failed": "{count} 件が失敗",
  "search.confirm.cta": "すべて置換",
  "search.confirm.heading": "シーンをまたいで置換",
  "search.confirm.summary": "{scenes}で {occurrences}を置換します。",
  "search.confirm.occurrences.one": "{count} か所",
  "search.confirm.occurrences.other": "{count} か所",
  "search.confirm.find": "検索：「{find}」",
  "search.confirm.replace": "置換：「{replace}」",
  "search.confirm.replaceDelete": "置換：（削除）",
  "search.confirm.scopeNote": "シーンの本文だけが対象です（フロントマターは対象外）。複数ファイルにわたる置換は元に戻せません。",
  "search.confirm.ack.series": "シリーズ全体の {count} シーンが編集されることを理解しました。",
  "search.confirm.ack.vault": "保管庫全体の {count} シーンが編集されることを理解しました。",
  "search.confirm.tick.series": "シリーズ全体を置換するには、確認のチェックボックスをオンにしてください。",
  "search.confirm.tick.vault": "保管庫全体を置換するには、確認のチェックボックスをオンにしてください。",


  "write.marker.pickerPlaceholder": "ToDo マーカーを挿入…",

  "write.codex.alreadyLink": "すでにリンクになっています。",
  "write.codex.createFailed": "{category}を作成できませんでした。",
  "write.codex.aliasFailed": "別名を追加できませんでした。",
  "write.codex.editorChanged": "「{name}」を作成しましたが、エディターの内容が変わったため、リンクは挿入しませんでした。",

  "write.prompt.button": "プロンプト",

  "write.nextUp.label": "次にやること：",
  "write.nextUp.placeholder": "次回の自分へのメモを残す…",
  "write.nextUp.saveFailed": "「次にやること」メモを保存できませんでした。",

};
