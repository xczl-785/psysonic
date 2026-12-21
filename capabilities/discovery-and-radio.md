# 推荐、混音与网络电台

## Quick Read

- **id**: `discovery-and-radio`
- **name**: 推荐、混音与网络电台

责任：发现和填充内容，以及独立电台入口；音频效果、普通队列操作及同步由相应页面拥有。

## Current Rules

### DISC-01: Lucky Mix 需要合格的来源。

按当前浏览范围、每服 AudioMuse 开关和菜单配置判断可用；从合格曲库及筛选项择源，必要时切换并交接队列。一次构建占一个撤销点；在尚未开播前失败可恢复原队列。

**Evidence**:
- `src/features/randomMix/utils/luckyMix.ts`（`buildAndPlayLuckyMix`）；`src/features/randomMix/utils/luckyMixLibraryPick.ts`；`src/features/randomMix/hooks/useLuckyMixAvailable.ts`
### DISC-02: 网络电台有独立播放状态。

电台页按有效服务器范围加载电台，根据服务器管理权限提供管理入口；电台有自己的当前站点和元数据，不能当成普通有曲长的歌曲。

**Evidence**:
- `src/features/radio/pages/InternetRadio.tsx`（`InternetRadio`）；`src/features/radio/hooks/useRadioMetadata.ts`；`src/features/playback/store/nextAction.ts`；`src/features/playback/store/nextActionOrbitRadio.test.ts`

## 验证边界
源码核对；未实测 AudioMuse 服务、目录提供方或直播源。推荐结果不是对服务可用性或覆盖率的承诺。
