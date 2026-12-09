/** Simplified Chinese UI strings — the `write` area (mirrors ../en/write.ts). */
import type { Catalog } from "../types";

export const write: Catalog = {
  // --- Drafts: the New draft dialog ---------------------------------------------
  "drafts.new.heading": "新建“{title}”的稿本",
  "drafts.new.intro": "复制书稿和全部规划，让你可以放手修改副本。原稿不受影响。",
  "drafts.new.name": "新稿本名称",
  "drafts.new.namePlaceholder": "编辑修改稿",
  "drafts.new.currentName": "当前稿本的名称",
  "drafts.new.currentNameDesc": "你现有的书稿将成为一个具名稿本。",
  "drafts.new.create": "创建稿本",

  // --- Host: the Rename project dialog ------------------------------------------
  "view.renameProject.heading": "重命名项目",
  "view.renameProject.allDrafts": "将重命名“{title}”的全部 {count} 个稿本。",
  "view.renameProject.oneDraft": "更新 Inkswell 记录该标题的所有位置。",
  "view.renameProject.title": "标题",
  "view.renameProject.renameFiles": "同时重命名文件夹和笔记",
  "view.renameProject.renameFilesDesc": "移动项目文件夹、索引笔记和规划笔记，使其与新标题一致。无论是否勾选，场景、设定集条目和封面都能正常使用。",
  "view.renameProject.willMove.one": "将移动 {count} 项。",
  "view.renameProject.willMove.other": "将移动 {count} 项。",
  "view.renameProject.willMoveTo.one": "将移动 {count} 项 → {path}。",
  "view.renameProject.willMoveTo.other": "将移动 {count} 项 → {path}。",
  "view.renameProject.noMoves": "不移动任何文件，只修改标题。",

  // --- Navigation: destinations and sub-tabs (nav-model) -------------------------
  "nav.home": "主页",
  "nav.home.phone": "场景",
  "nav.plan": "规划",
  "nav.tab.overview": "概览",
  "nav.tab.beats": "节拍",
  "nav.tab.structure": "结构",
  "nav.revise": "修订",
  "nav.tab.audit": "检查",
  "nav.tab.revisionLog": "修订日志",
  "nav.tab.analysis": "分析",
  "nav.publish": "发布",
  "nav.tab.compile": "编译",
  "nav.tab.checklist": "清单",
  "nav.tab.launch": "上市",
  "nav.codex": "设定集",
  "nav.track": "追踪",
  "nav.search": "搜索",
  "nav.customize": "自定义",
  "nav.help": "帮助",

  // --- Host: the project header and its actions menu -----------------------------
  "view.header.noProject": "还没有项目",
  "view.header.project": "项目",
  "view.header.allProjects": "全部项目",
  "view.header.standalone": "独立作品",
  "view.header.archived": "已归档",
  "view.header.draft": "稿本",
  "view.header.actions": "项目操作",
  "view.actions.renameProject": "重命名项目",
  "view.actions.exportBible": "导出故事圣经…",
  "view.actions.unarchive": "取消归档项目",
  "view.actions.archive": "归档项目",
  "view.actions.newDraft": "新建稿本",
  "view.actions.renameDraft": "重命名稿本",
  "view.actions.deleteDraft": "删除稿本",

  // --- Host: the rail's item menu -----------------------------------------------
  "view.rail.moveUp": "上移",
  "view.rail.moveDown": "下移",
  "view.rail.reset": "重置导航栏顺序",

  // --- Host: the phone "use a larger screen" redirect ----------------------------
  "view.redirect.thisView": "此视图",
  "view.redirect.fullLayoutOn": "已开启完整布局，可在“设置 → 布局”中切换回来。",

  // --- Phone: the bottom bar and the More sheet ----------------------------------
  "phone.bar.more": "更多",
  "phone.more.captureIdea": "记录灵感",

  // --- Status bar ----------------------------------------------------------------
  "view.statusBar.sprint": "✍ {words} 字 · {time}",
  "view.statusBar.sprintLabel": "冲刺：{words} 字，剩余 {time}",
  "view.statusBar.challengeLabel": "挑战：今天需写 {needed} 字，已写 {today} 字；总计 {written}/{target} 字（点击查看统计）",
  "view.statusBar.todayLabel": "Inkswell：今日已写字数（点击查看统计）",

  // --- Search: controls ----------------------------------------------------------
  "search.scope.draft": "当前稿本",
  "search.scope.story": "整个故事",
  "search.scope.series": "整个系列",
  "search.scope.vault": "整个仓库",
  "search.empty.noProject": "还没有可搜索的多场景项目。",
  "search.query.placeholder.one": "搜索 {count} 个场景…",
  "search.query.placeholder.other": "搜索 {count} 个场景…",
  "search.replace.placeholder": "替换为…（留空则删除）",
  "search.replace.button": "全部替换…",
  "search.option.matchCase": "区分大小写",
  "search.option.wholeWord": "全词匹配",
  "search.option.includeArchived": "包括已归档",
  "search.filter.status": "状态",
  "search.filter.pov": "视角",
  "search.filter.chapter": "章节",
  "search.filter.plotline": "情节线",
  "search.filter.character": "人物",
  "search.filter.any": "任意",

  // --- Search: results -----------------------------------------------------------
  "search.empty.prompt": "输入内容搜索书稿，或设置筛选条件列出匹配的场景。",
  "search.empty.noMatches": "没有匹配项。",
  "search.summary.matches": "{scenes}中有 {matches}",
  "search.summary.matchCount.one": "{count} 处匹配",
  "search.summary.matchCount.other": "{count} 处匹配",
  "search.summary.ofScenes.one": "{shown}/{count} 个场景",
  "search.summary.ofScenes.other": "{shown}/{count} 个场景",
  "search.summary.filtered.one": "{count} 个场景符合筛选条件",
  "search.summary.filtered.other": "{count} 个场景符合筛选条件",
  "search.summary.capped": "{summary}，仅显示前 {cap} 条，请细化搜索条件。",
  "search.result.archived": "已归档",
  "search.result.synopsis": "梗概",
  "search.result.line": "第 {line} 行",
  "search.result.synopsisNotice": "这处匹配位于场景梗概中，而不是书稿正文。",

  // --- Search: replace -----------------------------------------------------------
  "search.replace.done.one": "已在 {count} 个场景中替换 {replaced} 处",
  "search.replace.done.other": "已在 {count} 个场景中替换 {replaced} 处",
  "search.replace.skipped": "跳过 {count} 个",
  "search.replace.failed": "失败 {count} 个",
  "search.confirm.cta": "全部替换",
  "search.confirm.heading": "跨场景替换",
  "search.confirm.summary": "在{scenes}中替换 {occurrences}。",
  "search.confirm.occurrences.one": "{count} 处",
  "search.confirm.occurrences.other": "{count} 处",
  "search.confirm.find": "查找：“{find}”",
  "search.confirm.replace": "替换为：“{replace}”",
  "search.confirm.replaceDelete": "替换为：（删除）",
  "search.confirm.scopeNote": "只作用于场景正文（从不修改属性）。跨文件的替换无法撤销。",
  "search.confirm.ack.series": "我知道这会修改整个系列中的 {count} 个场景。",
  "search.confirm.ack.vault": "我知道这会修改整个仓库中的 {count} 个场景。",
  "search.confirm.tick.series": "请勾选确认框后再执行整个系列的替换。",
  "search.confirm.tick.vault": "请勾选确认框后再执行整个仓库的替换。",


  "write.marker.pickerPlaceholder": "插入待办标记…",

  "write.codex.alreadyLink": "这已经是一个链接。",
  "write.codex.createFailed": "无法创建{category}。",
  "write.codex.aliasFailed": "无法添加别名。",
  "write.codex.editorChanged": "已创建“{name}”，但编辑器内容已变化，未插入链接。",

  "write.prompt.button": "提示",

  "write.nextUp.label": "下次写：",
  "write.nextUp.placeholder": "给下次写作的自己留个便条…",
  "write.nextUp.saveFailed": "无法保存下次写作便条。",

};
