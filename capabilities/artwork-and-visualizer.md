# 曲库图像与音频可视化

## Quick Read

- **id**: `artwork-and-visualizer`
- **name**: 曲库图像与音频可视化

责任：封面/艺人图像的选择和缓存，Now Playing 与全屏音频可视化；不修改服务端原图，不接管音频处理。

## Current Rules

### VIS-01: 专辑封面默认服务端。

Apple、Last.fm 启用后才参与优先级链；禁用会触发对应缓存清理。封面按所属服务器解析；当前活动服务器不是曲目归属的替代。

**Evidence**:
- `src/store/authStoreDefaults.ts`（`DEFAULT_COVER_SOURCES`）、`src/features/settings/components/IntegrationsTab.tsx`（`externalSourcesSwitchedOff`）、`src/cover/resolveEntry.ts`（`resolveAlbumCoverEntry`、`resolveTrackCoverEntry`）
### VIS-02: 可选艺人背景。

fanart.tv 独立开关默认关闭，可分别提供背景、横幅，切换艺人时不把旧图当成新结果。

**Evidence**:
- `src/store/themeStore.ts`（`externalArtworkEnabled`）、`src/cover/useArtistFanart.ts`（`useArtistFanart`、`useArtistBanner`）
### VIS-03: 两个可视化面各自控制。

默认启用 bars、使用封面取色且失焦暂停，可独立关闭、换模式及调响应；展开不持久化，关闭该面撤销其展开/频谱订阅。电台和普通播放信号路径不同。

**Evidence**:
- `src/features/visualizer/store/visualizerStore.ts`、`src/features/visualizer/utils/visualizerModes.ts`（`VISUALIZER_MODES`）、`src/features/visualizer/hooks/useSpectrumFeed.ts`

## 验证边界
源码核对；未实测图源命中率、WebView 帧率或平台显示。
