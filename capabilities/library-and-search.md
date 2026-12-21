# 曲库、聚合与搜索

## Quick Read

- **id**: `library-and-search`
- **name**: 曲库、聚合与搜索

责任：服务端目录元数据入库、浏览、身份合并与检索。可播放字节归[离线与便携同步](offline-and-portable-sync.md)，服务端范围归[服务器连接](server-connections.md)。

## Current Rules

### LIB-01: 本地元数据索引。

有 full、delta、verify，队列等待空闲后串行执行，同服务器待处理工作可合并或升级；已有完整索引或正在同步时跳过初次全量。

**Evidence**:
- `src/lib/library/librarySyncQueue.ts`（`enqueueLibrarySync`、`queueInitialSyncIfNeeded`）；`src/lib/library/libraryReady.ts`（`libraryStatusIsReady`）
### LIB-02: 展示去重不改变来源。

合并结果可按 canonical identity 去重，不把裸曲目 ID 当跨服标识。播放、后续写入仍须定位具体来源。

**Evidence**:
- `src-tauri/crates/psysonic-library/src/canonical.rs`（`link_track`、`canonical_id_for`）；`src-tauri/crates/psysonic-library/src/cross_server.rs`（`run_cross_server_search`、`dedups_by_canonical_id`）
### LIB-03: 即时与高级检索。

即时查询防抖，范围变化不采用旧结果；已索引单服务器可并跑本地及在线查询，已索引多服等待对应索引就绪，不以活动服务器假冒完整结果。高级搜索支持索引查询及选定的网络文本、年代路径，无索引不保证能力完全等价。

**Evidence**:
- `src/features/search/hooks/useLiveSearchQuery.ts`、`src/lib/library/searchRace.ts`（`raceLiveSearch`）、`src/features/search/hooks/useAdvancedSearchRunner.ts`、`src/lib/library/advancedSearchLocal.ts`（`runLocalAdvancedSearch`、`runNetworkAdvancedYearAlbums`）

### LIB-04: 原生曲库按用户所选根目录扫描并发布索引。

递归读取 FLAC/MP3/M4A/AAC/ALAC/WAV/OGG/Opus/AIFF 的标签与时长；缺标题用文件名，无法解析的文件不阻塞。每个根映射为曲库范围中的目录；浏览与搜索沿用 SQLite，支持本地封面和真实目录树。手动刷新与防抖文件监听、启动后后台检查共享索引规则：未变化文件不重新读音频，实际变化只更新受影响的条目。同一来源内，仅当新旧文件可凭完整指纹唯一配对时保留曲目 ID，以及对应收藏、评分、播放统计、歌单归属和可复用的音频分析缓存。跨多次扫描的复制后删除、歧义重复文件不保证关联。

**Evidence**:
- `src-tauri/crates/psysonic-library/src/local_source.rs`、`src/features/settings/components/LocalMusicDirectories.tsx`。

### LIB-05: 原生收藏和评分归具体来源。

歌曲、专辑和艺人的收藏、评分直接写入所属原生曲库 SQLite；收藏页沿用带来源的原生索引查询。在同框浏览与混合队列中，不用当前活动配置替代条目的归属。原生写入不发送 Subsonic 请求。

**Evidence**:
- `src-tauri/crates/psysonic-library/src/local_source.rs`；`src/features/offline/utils/offlineActionPolicy.ts`（`offlineActionPolicyForSource`）。

## 验证边界
定向覆盖增量无写入、移动保留本地资产、歧义路径不合并。未覆盖极大曲库耗时、真实远端账号或跨机器共享目录。
