# 歌词与跟唱

## Quick Read

- **id**: `lyrics`
- **name**: 歌词与跟唱

侧栏和全屏歌词消费当前曲目；设置决定来源、优先级和显示。这里不写回音频文件或服务端歌词。

## Current Rules

### LYR-01: 来源显式开启。

新配置中服务端、LRCLIB、NetEase 来源默认均关；对远程来源，全关时不显示侧栏歌词，即使有嵌入或缓存。重载保留已有来源设置。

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

### LYR-04: 原生曲库优先本机歌词。

即使在线来源全关，优先读取同名 `.lrc`，再读支持的嵌入标签；无本机歌词时只试用户开启且可联网的 LRCLIB/NetEase，从不调用 Subsonic 取词。原文件及 LRC 只读。远程曲目的来源开关不变。

**Evidence**:
- `src-tauri/src/local_library.rs`（`local_library_lyrics`）；`src/features/lyrics/hooks/useLyrics.ts`。

## 验证边界
源码核对；未实测线上歌词提供方或歌曲格式矩阵。
