# 播放会话、队列与媒体控制

## Quick Read

- **id**: `playback-session`
- **name**: 播放会话、队列与媒体控制

播放器栏与队列面板负责播放控制及队列浏览、编辑；[音频处理](audio-processing.md)负责音质与过渡，[Orbit](sharing.md)拥有共享会话。本文以分支源码为准。

## Current Rules

### PLAY-01: 队列身份与恢复。

队列以服务器归属与歌曲 ID 定位，两台服务器的同 ID 不是同一首。持久化保存轻量引用。冷启动优先用本地索引补齐元数据；只有远端项目在必要时回退 `getSong`。原生文件夹条目查不到时保留队列引用，不借其他服务器解析。

**Evidence**:
- `src/features/playback/store/queueItemRef.ts`（`toQueueItemRefs`）、`src/features/playback/store/queueRestore.ts`（`hydrateQueueFromIndex`）、`src/features/playback/store/queueTrackResolver.ts`（`resolveBatch`）
### PLAY-02: 音源选择。

先按当前队列条目的来源判断。原生来源只构造本地曲库定位符或报告缺失；远端特殊条目可走自己的 `directStreamUrl`，但不能使用原生曲库定位符；常规远端曲目依次尝试手工离线副本、自动收藏离线副本、符合当前质量的临时缓存、服务器 HTTP 流。实时流的限码率和格式设置不替代离线副本的选择规则。

**Evidence**:
- `src/features/playback/utils/playback/resolvePlaybackUrl.ts`（`resolvePlaybackUrlForTrack`）
### PLAY-03: 服务端队列同步。

开启后，每台服务器只接收其拥有的引用，推送最多 1000 首；原生来源没有 Subsonic 队列写入；当前曲归属匹配才附进度。普通推送防抖；主动编辑和推送失败有保护，避免拉取覆盖本地。启动时只有同步已开、查询全成功且有数据、本地会话未变、恰有一台的队列结构变化等条件成立才应用对应服务器投影；进度不参与结构判断。

**Evidence**:
- `src/features/playback/store/queueSync.ts`（`syncUserQueueMutationToServer`、`pushRefsForServer`）、`src/features/playback/store/startupPlayQueueReconcile.ts`（`reconcileStartupPlayQueues`）
### PLAY-04: 完播事件边界。

自然结束包括普通结尾、无缝衔接及交叉淡化交接；手动切歌、拖动或换列表不是自然完播。无缝切换后的听歌记录归下一条队列引用的来源，不读取切换前的队列索引。

**Evidence**:
- `src/features/playback/store/naturalTrackEnd.ts`（`emitNaturalTrackEnd`）、`src/features/playback/store/audioEventHandlers.ts`、`src/features/playback/store/gaplessQueueAdvance.ts`（`applyGaplessQueueAdvance`）
### PLAY-05: 三种控制入口。

应用内键位、全局快捷键及系统媒体控制分别接入；非 debug 构建注册原生平台媒体控制，Linux 与 Windows 还有对应会话/窗口依赖。动作可能经共享会话路由，不一定直接执行本地 transport。

**Evidence**:
- `src/shortcuts/runtime.ts`（`matchInAppShortcutAction`）、`src/store/globalShortcutsStore.ts`、`src-tauri/src/startup/platform_media.rs`（`initialize`）、`src/features/playback/store/playbackRouting.ts`（`withPlaybackRouting`）

### PLAY-06: 原生曲库沿用播放队列。

前端交给音频引擎的是来源和曲目 ID 的路径无关定位符；原生端授权后通过现有本机音频协议打开原文件，支持 seek 和 gapless。缺失文件走播放器错误/跳过路径；持久队列不保存原文件绝对路径。过渡预载使用后续条目自己的来源，启用远端热缓存也不会跳过原生文件的交叉淡化预载。保存混合队列为歌单时，仅保存所选歌单来源拥有的引用。

**Evidence**:
- `src/lib/media/nativeLocalSource.ts`；`src-tauri/crates/psysonic-audio/src/native_local_input.rs`；`src/features/playback/store/playTrackAction.ts`；`src/features/playback/store/crossfadePreload.ts`（`maybeCrossfadeBytePreload`）；`src/features/queue/components/QueuePanel.tsx`（`handleSave`、`queueTrackIdsForServerProfile`）。

## 验证边界
混合队列的同 ID 所有者、冷恢复、预载和歌单来源投影有自动化覆盖；用的是受控 IPC，不代表系统媒体键、实机音频设备或远端服务实测。
