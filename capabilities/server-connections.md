# 音乐服务器连接

## Quick Read

- **id**: `server-connections`
- **name**: 音乐服务器连接

责任：服务器配置、端点选择、能力探测、当前连接与合并曲库范围的边界。具体目录归[曲库与搜索](library-and-search.md)。

## Current Rules

### SERVER-01: 每个配置独立选路。

可有主、备地址；优先探测可用局域网端点，记忆该配置的成功路由，允许粘滞公网路由重新让位于更优局域网端点；全部失败时丢弃旧成功结果。路由可达不等于支持扩展。附加请求头按实际目标地址校验和选取，不是全局开关。

**Evidence**:
- `src/lib/server/serverEndpoint.ts`（`ensureConnectUrlResolved`、`invalidateReachableEndpointCache`）；`src/lib/server/serverHttpHeaders.ts`（`headersForServerRequest`）
### SERVER-02: 身份与选路不等同。

Profile ID、本地索引键和连接地址有不同职责。合并库沿配置顺序选择可用服务器，各有文件夹范围；无显式成员时可退回活动服务器或已知配置，显式成员全部不可用时不偷换无关服务器。

**Evidence**:
- `src/lib/server/serverLookup.ts`（`findServerInListByIdOrIndexKey`）；`src/lib/library/libraryBrowseScope.ts`（`deriveLibraryBrowseScope`、`deriveLibraryBrowseServerIdsWithFallback`）
### SERVER-03: 本机接入不是原生文件夹模式。

本 fork 提供独立 Windows x64 loopback Navidrome 入口，仍需在服务器上建账号和扫描，并在客户端连接。以 [server README](../server/README.md) 为操作依据。原生目录与该入口相互独立。

**Evidence**:
- `server/README.md`；`docs/deferred/README.md`。

### SERVER-04: 原生目录是一等来源，不是一台服务器。

首次启动可选本地曲库和音乐目录，无需账号或 Subsonic 服务。原生配置使用保留的 `local-<uuid>` 索引键，远端地址不能占用该保留命名空间；本地配置不执行端点探测、远程同步、队列上传或 scrobble。其连接指示器显示扫描失败/进度而非断线。原生曲库与远端配置可独立切换，也可同时勾选进浏览范围；播放和收藏等操作仍按条目来源路由。切回远端配置仍走原有路由。

**Evidence**:
- `src/features/auth/pages/Login.tsx`、`src/store/authStoreTypes.ts`、`src/lib/server/serverBaseUrl.ts`、`src/lib/network/subsonicNetworkGuard.ts`。

## 验证边界
源码核对；未实测 LAN/公网切换、服务端版本兼容或启动 Navidrome。
