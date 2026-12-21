# Task board

## 原生本地曲库 · Wave 1

- **M1**：本地来源与 SQLite 目录扫描、浏览/搜索、原文件播放、手动目录管理。
- **M2**：原文件音频分析、本地歌词、真实目录树。
- **交付**：已验收并合入 `origin/personal`，上游同步分支不动。
- [能力入口](../capabilities/library-and-search.md#lib-04-原生曲库按用户所选根目录扫描并发布索引)

## 原生本地曲库 · Wave 2

- **M3**：[收藏与评分](../capabilities/library-and-search.md#lib-05-原生收藏和评分归具体来源)、[普通歌单与 M3U](../capabilities/playlists.md#pl-04-原生普通歌单与-m3u)、[播放记录与统计](../capabilities/listening-insights.md#current-rules)。
- **M4**：[增量同步与移动识别](../capabilities/library-and-search.md#lib-04-原生曲库按用户所选根目录扫描并发布索引)、[本地和远端并存](../capabilities/server-connections.md#server-04-原生目录是一等来源不是一台服务器)。
- **交付**：已验收并合入 `origin/personal`，上游同步分支不动。
- [未安排事项](deferred/README.md#原生本地曲库)

## 桌面界面重塑

- **Wave 1**：NetEase 明暗主题、双栏与队列抽屉、双行播放器、核心导航。
- **Wave 2**：黑胶与同步歌词、曲目/收藏/歌单/专辑页面一致性。
- **交付**：`feat/ui-redesign` 交审，验收前不合入 `personal`，上游同步分支不动。
- [能力入口](../capabilities/appearance.md#theme-04-桌面主界面与播放展示各有一层)
