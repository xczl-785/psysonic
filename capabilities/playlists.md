# 歌单管理

## Quick Read

- **id**: `playlists`
- **name**: 歌单管理

责任：拥有者明确的服务端歌单及其内容、智能规则和展示组织；队列、共享、离线及设备同步有独立所有者。

## Current Rules

### PL-01: 合并浏览不改变写入归属。

列表可跨服；详情、删除和增删/排序以具体服务端归属为准。删除不回退到活动服务器，智能删除和普通删除走各自接口。在跨服队列加入曲目不代表可写入任意服务器的歌单。

**Evidence**:
- `src/lib/api/subsonicPlaylists.ts`（`getPlaylistsForServersSettled`、`getPlaylistForServer`、`updatePlaylist`）；`src/features/playlist/utils/playlistOwnedMutation.ts`（`deleteOwnedPlaylist`）、`src/features/playlist/utils/addTracksToPlaylistWithDedup.ts`
### PL-02: 智能规则走 Navidrome。

创建、编辑仅在支持的 Navidrome 入口，拒绝空条件，按服务器能力生成规则。保存后尝试回读，可提示服务器遗漏条款；比较读取失败不回滚已成功写入。

**Evidence**:
- `src/features/playlist/utils/runPlaylistsSaveSmart.ts`（`runPlaylistsSaveSmart`）；`src/features/playlist/utils/smartPlaylistRules.ts`（`emitSmartRulesDocument`）；`src/lib/api/navidromeSmart.ts`
### PL-03: 组织与归属分离。

文件夹、标签、多选、拖拽是呈现和管理入口，不替代服务端归属。

**Evidence**:
- `src/features/playlist/store/playlistFolderStore.ts`、`src/features/playlist/store/playlistTagStore.ts`、`src/features/playlist/hooks/usePlaylistSelection.ts`

## 验证边界
源码核对；未运行服务器写回或多服编辑。
