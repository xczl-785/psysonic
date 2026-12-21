# 主题与界面个性化

## Quick Read

- **id**: `appearance`
- **name**: 主题与界面个性化

Settings → Themes 管主题；Appearance 负责字体和缩放，Personalisation 负责界面布局。不负责音频、队列和图像提供方。

## Current Rules

### THEME-01: 内置、社区和导入是不同入口。

内置主题可直接选；社区安装受应用最低版本约束；本地 ZIP 需满足清单和 CSS 要求，不能覆盖内置 ID。本地可导入不代表通过社区审核。

新配置默认 NetEase Dark，已有明确主题不被替换。NetEase Light 和之前的内置主题仍可在 Settings → Themes 选择。

**Evidence**:
- `src/config/startupSplashPalettes.ts`（`DEFAULT_THEME_DARK`）、`src/lib/themes/startupThemeAppearance.test.ts`
- `src/features/settings/components/ThemesTab.tsx`、`src/lib/themes/validateThemePackage.ts`（`validateThemePackage`）、`src/lib/themes/installThemeFromRegistry.test.ts`
### THEME-02: 调度与平台。

关闭调度回手选；开启可按本地时钟或系统深浅色，前者按分钟、后者随系统变化。Linux 可读桌面调色板，也可用 `PSYSONIC_PALETTE_FILE`；不视为跨平台承诺。选择顶栏亮/暗按钮会立即手动切换到对应 NetEase 主题，并停用自动切换与桌面跟随，但保留调度时段和日夜主题。

**Evidence**:
- `src/app/ThemeToggle.tsx`、`src/app/ThemeToggle.test.tsx`
- `src/store/themeStore.ts`（`getScheduledTheme`）、`src/app/hooks/useThemeScheduler.ts`、`src-tauri/src/desktop_palette.rs`
### THEME-03: 字体、尺度、布局。

字体（含 OpenDyslexic）和 UI 缩放独立于主题；个性化配置侧栏、首页、艺人/专辑/歌单/收藏、播放器和队列工具栏。

**Evidence**:
- `src/features/settings/components/AppearanceTab.tsx`、`src/store/fontStore.ts`（`psysonic_font`）、`src/features/settings/components/PersonalisationTab.tsx`

## 验证边界
源码核对；未运行窗口或外部主题安装。
