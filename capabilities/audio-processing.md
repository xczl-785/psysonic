# 音频处理、分析与曲间过渡

## Quick Read

- **id**: `audio-processing`
- **name**: 音频处理、分析与曲间过渡

[播放会话](playback-session.md)决定队列和音源；这里负责原生音频引擎与过渡行为。

## Current Rules

### AUDIO-01: 引擎接管。

播放与预载走独立原生命令，音量、均衡等参数由引擎接受；界面显示值不是引擎生效证明。

**Evidence**:
- `src-tauri/crates/psysonic-audio/src/commands.rs`（`audio_play`）、`src-tauri/crates/psysonic-audio/src/preload_commands.rs`（`audio_preload`）、`src-tauri/crates/psysonic-audio/src/mix_commands.rs`（`audio_set_eq`）
### AUDIO-02: 响度与速度。

归一化分关闭、LUFS、ReplayGain。LUFS 切曲保留目标并清掉上一曲的增益显示，等待引擎回报；ReplayGain 按标记和配置回退。速度处理默认关，Orbit 同步时保留偏好但关闭发给引擎的速率处理。

**Evidence**:
- `src/features/playback/store/normalizationSnapshot.ts`（`deriveNormalizationSnapshot`）、`src/features/playback/utils/audio/resolveReplayGainDb.ts`、`src/features/playback/store/playbackRateStore.ts`（`syncPlaybackRate`）
### AUDIO-03: 按服务器管理分析策略。

原生分析提供响度、波形、节奏数据；默认 `lazy`，支持按服务器覆盖；`advanced` 并行度 1–20。

**Evidence**:
- `src-tauri/crates/psysonic-analysis/src/commands.rs`、`src-tauri/crates/psysonic-analysis/src/track_analysis_plan.rs`、`src/lib/library/analysisStrategy.ts`（`DEFAULT_ANALYTICS_STRATEGY`、`clampAdvancedParallelism`）
### AUDIO-04: 过渡选择。

固定淡化与无缝播放有独立引擎设置；AutoDJ 根据尾部静音、重叠、曲目淡出与引擎窗口决定是否提前接管，接管时抑制引擎淡化。单曲循环不进入下一项 AutoDJ；无下一项且不循环队列时不交接。专辑顺序例外要求相同服务器及专辑顺序连续，跨碟须能确认排序；手动切曲另判，不等同尾部触发。

**Evidence**:
- `src/features/playback/utils/playback/autodjAutoAdvance.ts`（`shouldJsDriveAutodjTransition`、`nextQueueRefForTransition`）、`src/features/playback/utils/playback/autodjAlbumGapless.ts`（`isOrderedAlbumPair`）、`src/features/playback/utils/playback/autodjManualBlend.ts`

### AUDIO-05: 原生文件用原始音频分析。

原生曲库定位符解析到真实文件后，走既有原文件 provenance 分支供波形、响度与过渡使用；不通过服务器转码，也不把原文件写入离线缓存。分析策略仍由现有用户设置决定。

**Evidence**:
- `src-tauri/crates/psysonic-audio/src/native_local_input.rs`；`src-tauri/src/startup/services.rs`。

## 验证边界
核对引擎与 AutoDJ 测试源码；未运行测试、设备切换或听感对照。
