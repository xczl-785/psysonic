# 离线、下载与便携同步

## Quick Read

- **id**: `offline-and-portable-sync`
- **name**: 离线、下载与便携同步

责任：本地可播媒体、离线浏览、下载/固定及目标设备导出。元数据已索引不等于音频已存本机；播放器如何选源见[播放会话](playback-session.md)。

## Current Rules

### OFFLINE-01: 离线浏览与可播性。

结合活动服务器可达性与浏览器离线提示判定（另有开发覆盖开关）。中立媒体解析接缝交给离线策略处理专辑、艺人和歌单；只有可用文件才能离线播放。

**Evidence**:
- `src/features/offline/utils/offlineBrowseMode.ts`（`isOfflineBrowseActive`）、`src/features/offline/utils/offlineLocalBrowse.ts`（`fetchBrowsableLocalTrackDtos`）、`src/features/offline/utils/offlineMediaResolve.ts`
### OFFLINE-02: 只读与固定任务。

离线浏览统一屏蔽要求服务端的收藏、评分、歌单写入及下载、固定、scrobble 等动作。固定有单独入队、重试、取消生命周期，不等同目录索引。

**Evidence**:
- `src/features/offline/utils/offlineActionPolicy.ts`；`src/features/offline/utils/offlinePinQueue.ts`（`enqueueOfflinePin`、`retryFailedOfflinePin`）
### OFFLINE-03: 便携设备同步先计划后执行。

选目标目录和源后生成原生预览；拒绝缺失目标/源及多来源服务器的计划。如果目标、源/删除集、布局或转码设置在计算时变更，预览失效。确认执行携带目标设备身份与计划 ID。不是应用内离线下载。

**Evidence**:
- `src/features/deviceSync/utils/runDeviceSyncExecution.ts`（`runDeviceSyncSummaryPrompt`、`runDeviceSyncExecute`）；`src/features/deviceSync/utils/deviceSyncOwnerKeys.ts`（`deviceSyncOwnerKey`）

## 验证边界
源码核对；未跑真实断网、可移除设备和同步中断复验。
