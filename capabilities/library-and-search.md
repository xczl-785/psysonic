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

递归读取 FLAC/MP3/M4A/AAC/ALAC/WAV/OGG/Opus/AIFF 的标签与时长；缺标题用文件名，无法解析的文件不阻塞。每个根映射为曲库范围中的目录；手动刷新替代该来源索引，浏览与搜索沿用 SQLite。支持本地专辑封面（嵌入或同目录 cover/folder/front）及真实目录树。首版不监听文件变更或跟踪跨目录移动。

**Evidence**:
- `src-tauri/crates/psysonic-library/src/local_source.rs`、`src/features/settings/components/LocalMusicDirectories.tsx`。

## 验证边界
源码核对；未测大库耗时、网络切换或真实多服索引。
