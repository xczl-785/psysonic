# 歌词与跟唱

## Quick Read

- **id**: `lyrics`
- **name**: 歌词与跟唱

侧栏和全屏歌词消费当前曲目；设置决定来源、优先级和显示。这里不写回音频文件或服务端歌词。

## Current Rules

### LYR-01: 来源显式开启。

新配置中服务端、LRCLIB、NetEase 来源默认均关；全关时不显示侧栏歌词，即使有嵌入或缓存。重载保留已有来源设置。

**Evidence**:
- `src/store/authStoreDefaults.ts`（`DEFAULT_LYRICS_SOURCES`）、`src/store/authStoreRehydrate.ts`（`lyricsSources`）
### LYR-02: 来源与缓存。

启用后可复用会话 RAM 结果，未命中时依次尝试本地媒体嵌入、IndexedDB、按顺序启用的在线来源。手动刷新清本曲两层缓存；同 ID 按服务器分隔。

**Evidence**:
- `src/features/lyrics/hooks/useLyrics.ts`（`useLyrics`）；`src/features/lyrics/hooks/useLyrics.embedded.test.ts`、`src/features/lyrics/hooks/useLyrics.refresh.test.ts`
### LYR-03: 时间与语言层。

有逐词时间才逐词高亮，有 LRC 行时间则跟随或跳转行，纯文本不假设时间。增强服务端格式依据能力探测；返回的翻译、读音在客户端显示时与原文配对，不替换来源。

**Evidence**:
- `src/features/lyrics/components/LyricsPane.tsx`、`src/features/fullscreenPlayer/components/FsLyricsRail.tsx`、`src/features/lyrics/hooks/useWordLyricsSync.ts`、`src/features/lyrics/hooks/useLyricsTranslation.ts`

## 验证边界
源码核对；未实测线上歌词提供方或歌曲格式矩阵。
