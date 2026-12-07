# herdr-workbench

面向多 Agent 并行开发的 [Herdr](https://herdr.dev) 工程工作台：在同一窗口中管理
Agents，并随时打开 Files、Changes、PR、Health 和 Git Graph，不需要离开终端。
本项目来自一套已投入日常使用的 Herdr App 0.1.20 配置，安装、更新和卸载均为
非破坏性设计。

![herdr-workbench 布局](preview.png)

> **状态：** v0.4.1 在 v0.4.0 Image Preview（直接双击终端 Kitty 图片，或从 Files、
> Ctrl+单击图片路径打开）基础上加固了生命周期工具、缩放坐标与上游 Mod 边界行为。参见
> [GitHub Release](https://github.com/xiangnan0811/herdr-workbench/releases/tag/v0.4.1)
> 与[发布状态](#发布状态)。

## 核心能力

- **并行 Agent 管理。** 左侧 Spaces 与 Agent Inbox 和终端并排，持续显示
  working、blocked、done、idle 状态，支持项目、worktree、筛选、置顶和稍后处理。
- **一键打开工程面板。** `Ctrl+Alt+1`–`4` 分别打开 Files、Changes、PR、Health；
  `Ctrl+Alt+5` 打开 Git Graph；`Ctrl+Alt+0` 隐藏右侧面板。
- **完整 Git 工作区检查。** 查看全部 worktree、本地/远程跟踪分支、stash、
  upstream、ahead/behind 和未推送提交，再决定如何清理。
- **只读清理验收。** 在 Repository Health 保存基线，Agent 完成后比较文件、
  worktree、分支、stash 和未推送提交的变化；只记录证据，不执行删除。
- **可选 OMP 集成。** 安装 OMP 时可同步会话标题；未安装时普通终端与所有面板照常工作。
- **非破坏性安装。** 不覆盖已有 Layout、Mod、快捷键；命名冲突时可安装带命名空间
  的副本。
- **不重新设计界面。** 本仓库封装的是已在实际使用的配置，不是新的 UI 方案。

## 包含内容

一个 `layouts/workbench.json`、12 个 Mod、三款可选亮色主题、6 个 Layout 快捷键、最小设置示例、
上游锁定与补丁、测试、CI，以及安装/更新/卸载工具。

| 区域 | 能力 | Mod |
| --- | --- | --- |
| Agents | 状态收件箱、项目、worktree、筛选、置顶、稍后处理 | `t3-inbox` |
| Spaces | 同名 Space 消歧、目录/分支标签 | `better-sidebar` |
| Tab bar | Files、Changes、PR、Health、Graph、Hide | `workbench-tabs` |
| Files | 仓库文件树、查看器、打开/定位 | `better-files` |
| 图片 | 终端内嵌图片与图片路径预览，支持缩放、拖拽、Fit/1:1 | `image-preview` |
| Changes | Worktree 选择、pin/follow、历史、拆分 diff、暂存/提交 | `better-changes` |
| PR / CI | PR、检查、讨论、文件、worktree | `branch-pr` |
| Graph | 提交图、引用、仓库选择、Fetch | `git-graph` |
| Health | 只读 worktree/分支/stash/未推送提交、快照比较 | `repository-health` |
| Search | 文件、分支、PR、Issue 搜索入口 | `better-search` |
| Config | Herdr 与 Mod 设置编辑器 | `better-config` |
| Alerts | 有界桌面通知队列 | `better-alerts` |

`image-preview` 的终端双击入口需要带 `terminalImageFile` 与
`terminal_image_viewer` 的 Herdr 构建（本仓库提供独立原生补丁）；正式版
0.1.20 可安全加载；Files 的 `Preview` 按钮会保留并在打开时明确报告缺少
`imageFile` 能力，Ctrl+单击图片路径则交回系统处理。精确上游 commit、
本地修改、许可证和完整性哈希见
[`maintenance/mods-manifest.json`](maintenance/mods-manifest.json)，每个 Mod 另有
`SOURCE.md`。

## 布局与快捷键

左侧 320 px 固定宽侧栏、46 px Engineering Tab Bar、活动终端，以及默认隐藏的 368 px 右侧
栈。通知浮层不占 pane。无标题栏；Layout 中 `pane_gaps` 默认为 `off`（`config/settings.example.json`
设为 `"4"` 以启用 4 px 间距）。

`keys.json` 只包含 Layout 级配置：

| 快捷键 | 动作 |
| --- | --- |
| `Ctrl+Alt+1` | 显示 Files |
| `Ctrl+Alt+2` | 显示 Changes |
| `Ctrl+Alt+3` | 显示 PR |
| `Ctrl+Alt+4` | 显示 Health |
| `Ctrl+Alt+5` | 打开 Git Graph |
| `Ctrl+Alt+0` | 隐藏右侧面板 |

可选的全局 Search/Config 绑定记录在
[`config/keys.reference.json`](config/keys.reference.json)，安装器不会添加，也不会
覆盖已有的 `layout:<name>`。

## 安装

运行要求：Herdr App 0.1.20、`git`；可选的安装工具需要 Node.js 20+。Layout 本身
不需要 npm install、构建或下载。

### Gallery / Agent 原生流程

Gallery Agent 读取 [`RECIPE.md`](RECIPE.md) 和文件后：

1. 将 `layouts/workbench.json` 复制到 Herdr 配置的 `layouts/`。
2. 将 `mods/` 下 12 个目录复制到配置的 `mods/`。
3. 只把 `keys.json` 中的 `layout:workbench` 合并进现有 `keys.json`。
4. 对每个 Mod 运行 `herdr-app check`，再切换 Layout。

`RECIPE.md` 和 `preview.png` 不复制进配置。如果 Layout 名或 Mod 目录已存在，必须
重命名新副本，并同步修改 Layout、资源路径、命令和快捷键前缀，不能覆盖用户文件。
[`tests/gallery-install.test.mjs`](tests/gallery-install.test.mjs) 在不使用项目安装器
的情况下验证了此冲突流程。

### 可选的项目安装器

```sh
npm test
npm run check
node maintenance/check-mods.mjs --rehearse   # 需要 herdr-app
node tools/install.mjs --dry-run
node tools/install.mjs --layout-name workbench
```

安装器只是便利工具，不是 Gallery 安装的必需条件。它会先把所有 Mod 复制到临时目录并
运行 `herdr-app check`，通过后才写入；默认遇到同名 Layout 或 Mod 直接中止。保留两者：

```sh
node tools/install.mjs --layout-name workbench --on-conflict rename
```

常用参数：

```text
--app-home DIR       配置目录（默认 $HERDR_APP_HOME 或 ~/.config/herdr-app）
--layout-name NAME   安装为 NAME（默认 workbench）
--dry-run            只打印计划，不写入
--on-conflict MODE   abort（默认）或 rename
--skip-keys          不添加 Layout 快捷键段
--no-check           跳过 herdr-app check（不推荐）
--themes-only        只安装亮色主题，不安装 Layout/Mod
--no-themes          不安装亮色主题（会记录选择；之后 update 不会自动补装，可用 --themes-only 添加）；若已拥有已安装主题，完整安装会拒绝此参数
--no-build            不构建可选 Branch PR helper
--create-home        目录不存在时创建
```

临时配置试装：

```sh
tmp=$(mktemp -d)
node tools/install.mjs --app-home "$tmp" --create-home --layout-name workbench-test --no-build
HERDR_APP_HOME="$tmp" herdr-app check
node tools/uninstall.mjs --app-home "$tmp" --dry-run
```

Branch PR helper 从随仓库分发的 Apache-2.0 Go 源码构建。缺少 Go 时安装继续并打印
警告，只有 Branch PR 显示 helper 不可用，其他功能不受影响。

## 亮色主题

仓库提供三款可选亮色主题，安装器默认一并安装，也可单独安装：

```sh
node tools/install.mjs --themes-only --create-home
```

在 **Settings → Look → Theme → Light** 中选择 `Wb Daylight`（中性偏冷）、
`Wb Linen`（暖纸色）或 `Wb Mist`（低彩度冷灰）。最终背景/Chrome/Surface/选中色分别为
`#F7F9FC/#E6EBF3/#F0F4F9/#D8E7FA`、`#FAF8F4/#EAE6DF/#F2EEE7/#E8DDC7`、
`#F5F8F8/#E3EBE9/#ECF2F0/#D4E7E3`。每个 Layout 独立保存亮色/暗色选择，不会自动切换，
也不会覆盖用户主题。Herdr 0.1.20 用文件名作为显示名，因此稳定 ID `wb-daylight` 等显示为
`Wb ...`；没有单独的显示名字段。主题文件支持热重载，应用重启后选择仍然保留。

**卸载前先切换到其他主题。** Herdr 0.1.20 在当前亮色主题文件被删除时不一定回退到
Paper；它可能继续保留失效 ID，并显示当前暗色主题，即使 Appearance 仍为 Light，重启后
也一样。重新放回文件即可热重载恢复。卸载器会检测并警告当前选中的主题，但不会改写用户的
亮/暗选择。

升级/卸载会处理已记录的主题；安装后被用户编辑过的主题不会被覆盖或删除，除非使用
`--force`。备份位于 `$XDG_STATE_HOME/herdr-workbench`。Gallery 原生流程只覆盖
Layout、Mod 和快捷键；需要主题时请自行复制 `themes/wb-*.json`。

OMP、pi、Codex、Claude Code 等终端应用保留自己的配色；Herdr 主题只改变外围
chrome 和 Workbench 面板，不重绘这些 TUI 的 ANSI 颜色或背景。

## 可选依赖

| 依赖 | 用途 | 缺失时 |
| --- | --- | --- |
| OMP | OMP 会话标题同步 | Tab 使用 Herdr/程序名，所有面板正常 |
| `gh` | Branch PR 数据、检查及部分搜索 | Branch PR 显示不可用，其他面板正常 |
| Go 1.22+ | 构建可选 Branch PR helper | 安装器警告并跳过，Layout 仍可安装 |
| Maple Mono NF CN | 推荐等宽字体 | Herdr 回退到系统/配置字体；不捆绑、不安装字体 |

## Repository Health 语言

公开版本默认 **英文**。需要简体中文时，在 `layouts/workbench.json` 的 Health 面板
加入：

```json
{ "mod": "repository-health", "props": { "language": "zh-CN" } }
```

也接受 `zh`；未知值回退英文。没有 i18n 框架，也没有额外依赖。个人参考布局可以
保留中文，公开 Layout 不强制。

## 安全与隐私

Layout 本身不主动联网，但 Mod 会在你打开的仓库中执行 `git`、`gh`、通知命令、
文件打开/编辑命令，并读写本地文件。Git Graph 最多每天请求一次 GitHub Releases；
Branch PR 使用机器上已有的 `gh` 登录；项目没有遥测。

共享机器上安装前请阅读 [`docs/SECURITY.md`](docs/SECURITY.md)。仓库不包含凭据、
Agent 会话记录、运行时状态、缓存或真实项目数据；预览图使用合成演示仓库和临时
Herdr 配置目录。

```sh
npm run privacy
npm run privacy:history
```

扫描器只是防线而非证明：它跳过二进制文件，也不会 OCR 截图。仍需人工检查
[`preview.png`](preview.png)。

## 更新、回滚与卸载

```sh
node maintenance/check-mods.mjs --updates   # 可选：联网检查上游 HEAD
node tools/update.mjs                       # 默认预演
node tools/update.mjs --apply               # 备份、仅更新匹配文件、校验
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

`update` 默认拒绝覆盖安装后被编辑过的文件，除非使用 `--force`。`uninstall` 只删除
记录在案的文件，默认在 `$XDG_STATE_HOME/herdr-workbench` 保留备份，并且只恢复安装器
添加的快捷键段。手动恢复与冲突处理见 [`docs/ROLLBACK.md`](docs/ROLLBACK.md)。

## 验证与兼容性

**v0.4.1 声明支持：** Linux x86_64 + Herdr App 0.1.20。macOS、Windows/WSL、其他
Wayland 合成器以及 100%/150% 之外的缩放均为**未验证**；它们不是本次发布的阻塞项，
但不得宣传为支持。

本地实际证据：

- `npm test`：66/66 通过（Gallery 原生流程、安装/更新/卸载暂存与 `.cache/` / `lstat` 软链保护、`better-changes` pin 探测保护、缺少 Go、缺少 `gh` 的面板状态、语言回退、重写、哈希、解析器、主题结构/对比度/生命周期、图片预览模型）。
- `npm run check`：12 个 Mod、Layout、快捷键、完整性、许可证和声明全部通过。
- `node maintenance/check-mods.mjs --rehearse`：真实 `herdr-app 0.1.20` 检查 12 个 Mod。
- 临时 Herdr 配置中的隔离安装/卸载，包括已存在 Mod、Layout 和全局快捷键。
- 仅保留 fake `herdr-app` 的 PATH 下验证缺少 Go 的安装路径。
- 在不含 `gh`/OMP 的 PATH、`--no-build` 和无效字体设置下隔离启动：工作台正常打开，
  Files/PR/Health 正常显示，状态无错误，仅出现字体回退警告。
- 不使用项目安装器的 Gallery 冲突安装流程。
- 隔离 Xvfb 中的人工预览，使用合成仓库。
- 隔离 Herdr Home 与 Xvfb 中的三款亮色主题：Settings 列出三款、GUI/CLI 切换、亮暗独立、
  Linen 重启持久化、热重载、Paper/Graphite 回归均通过。截图不进入发布树。

尚未端到端验证：GUI 启动时从 PATH 移除 Go（helper 未构建，缺失 Go 由安装/构建测试覆盖）、
真实 PR 数据、macOS、Windows/WSL。兼容性表只把实际运行过的组合标为已验证。

GitHub Actions 已配置测试、完整性、许可证、工作树和历史隐私扫描，配置文件位于
`.github/workflows/ci.yml`。

## 仓库结构

```text
layouts/workbench.json          Gallery Layout
mods/                           12 个 Mod 源码
keys.json                       6 个 Layout 快捷键
config/settings.example.json    最小设置示例
config/keys.reference.json      个人参考快捷键（不全局安装）
config/settings.reference.json  个人参考设置
themes/                         三款可选亮色主题（wb-daylight / wb-linen / wb-mist）
maintenance/                    清单、锁定、检查、补丁、原生补丁校验与基线
third_party/                    上游许可证与声明
tools/                          安装、更新、卸载、隐私扫描
tests/                          Node 测试，含 Gallery 原生流程
docs/                           安全、兼容性、维护、回滚、隐私、发布
.github/workflows/ci.yml        Linux CI
```

## 许可证

原创代码与文档为 Apache-2.0。第三方 Mod 保留各自许可证与版权，根目录 `LICENSE`
不能替代它们。发布前请阅读 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
无许可证的 OMP Auto Tabs 仅作为行为参考，未复制其代码。

## 发布状态

v0.4.1 是当前公开版本，仓库位于
[`xiangnan0811/herdr-workbench`](https://github.com/xiangnan0811/herdr-workbench)，
并已通过 `herdr-layout` Topic 被 Herdr 官方 Gallery 收录。
它保留 v0.2.0 的 Layout、v0.3.0 的三款可选亮色主题与 v0.4.0 的 Image Preview
（内置触发默认英文，自定义调用方可通过 `props.language` 设为 `zh-CN`），并加固了
安装/更新/卸载生命周期、UI 缩放坐标计算与多项 Mod 边界逻辑。
直接双击终端图片需要 [`docs/IMAGE-PREVIEW.md`](docs/IMAGE-PREVIEW.md)
中的可选原生补丁；正式版 0.1.20 可安全加载，但该手势不可用。与官方版并存的
独立补丁版见 [`docs/LOCAL-TRIAL.md`](docs/LOCAL-TRIAL.md)。

保留 `v0.1.0`、`v0.2.0`、`v0.3.0`、`v0.4.0` 与 `v0.4.1` 标签及历史。后续变更应发布新版本，
不移动已发布的标签。

## 文档

- [RECIPE.md](RECIPE.md) — Gallery 重建说明
- [CHANGELOG.md](CHANGELOG.md)
- [RELEASE_NOTES.md](RELEASE_NOTES.md)
- [docs/IMAGE-PREVIEW.md](docs/IMAGE-PREVIEW.md)
- [docs/UPSTREAM-IMAGE-PREVIEW.md](docs/UPSTREAM-IMAGE-PREVIEW.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)
- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- [docs/ROLLBACK.md](docs/ROLLBACK.md)
- [docs/PRIVACY.md](docs/PRIVACY.md)
- [docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md)
- [docs/LOCAL-TRIAL.md](docs/LOCAL-TRIAL.md)
- [docs/RELEASE.md](docs/RELEASE.md)
