# herdr-workbench

面向多 Agent 并行开发的 [Herdr](https://herdr.dev) 工程工作台：把 Agent 队列、
仓库标签、文件浏览、Diff、PR、CI、Git Graph、Worktree、仓库健康检查和清理验收
放在同一个 Layout 中。

![herdr-workbench 布局](preview.png)

> **状态：** v0.1.0 本地基线。尚未创建公开远程仓库，也未添加 Gallery Topic。
> 见[发布状态](#发布状态)。

## 这是什么

`herdr-workbench` 把一套已经投入日常使用的 Herdr App 0.1.20 配置整理为可复用
的 Layout 包：一个 `layouts/workbench.json`、11 个 Mod、6 个 Layout 快捷键、
最小设置示例、上游锁定、补丁、测试和安装/更新/卸载工具。

这是对现有工作流的**记录**，不是重新设计。界面分为三个工作区：

- **左侧：** Space 切换，以及 T3 Inbox Agent 队列。
- **中间：** 当前终端与 Engineering 标签栏。
- **右侧：** 可切换的检查面板：Files、Changes、PR、Health。

Git Graph 可从标签栏或命令面板打开；通知使用浮动弹窗，不占用终端面板。

## 包含的功能

| 区域 | 功能 | Mod |
| --- | --- | --- |
| 工作区 | 同名 Space 区分、文件夹/分支后缀、家目录路径缩短 | `better-sidebar` |
| Agent 队列 | T3 Agent 状态、项目、Worktree、筛选、固定、暂缓 | `t3-inbox` |
| 标签栏 | Engineering 标签与命令：Files、Changes、PR、Health、Graph、Hide | `sheet-tabs-omp` |
| 文件 | 仓库文件树与文件查看 | `better-files` |
| Diff | Worktree 选择、固定/跟随、历史、分栏 Diff | `better-changes` |
| PR/CI | 分支与 PR 上下文、Checks、讨论、文件、Worktree | `branch-pr`（可选 `gh`） |
| Git Graph | 提交图、引用、操作、仓库选择 | `git-graph` |
| 健康检查 | 只读本地 Git：Worktree、分支、Stash、快照、清理对比 | `repository-health` |
| 搜索 | 命令面板 Search 入口 | `better-search` |
| 设置 | Herdr 设置编辑器 | `better-config` |
| 通知 | 有界桌面通知队列 | `better-alerts` |

## Layout 与快捷键

`layouts/workbench.json`：320 px 侧栏、46 px 标签栏、活动终端、隐藏的 368 px
右侧面板栈，`better-alerts` 为浮动弹窗。它依赖 Herdr 自带的原生 Mod
`sheet-side` 与 `sheet-pane`。

`keys.snippet.json` 只定义 Layout 级快捷键：

| 快捷键 | 命令 |
| --- | --- |
| `Ctrl+Alt+1` | Files |
| `Ctrl+Alt+2` | Changes |
| `Ctrl+Alt+3` | PR |
| `Ctrl+Alt+4` | Health |
| `Ctrl+Alt+5` | Git Graph |
| `Ctrl+Alt+0` | 隐藏右侧面板 |

实际使用中还把 `Cmd+Alt+P` 映射到 Search、`Cmd+Alt+,` 映射到 Config；这些仅
记录在 `config/keys.reference.json`，安装器**不会**添加全局绑定，也不会覆盖
用户已有快捷键。

## 可选依赖与降级

| 依赖 | 用途 | 未安装时 |
| --- | --- | --- |
| OMP（oh-my-pi） | OMP 标签标题与相应命令面板入口 | 标签保留 Herdr 默认名称，入口不产生效果，其他面板正常 |
| `gh` | Branch PR 的 PR/Checks 数据 | Branch PR 提示不可用；Files、Changes、Health、Graph、终端正常 |
| Go 1.22+ | 编译可选的 Branch PR helper | 安装器跳过 helper，其余功能照常安装 |
| Maple Mono NF CN | 参考字体与 CJK 字形 | 回退到系统等宽字体，不影响功能 |

OMP 不是安装或使用本工作台的前提。OMP 标题解析在
`mods/sheet-tabs-omp/title.js` 中独立实现，未复制无许可证的
`herdr-omp-auto-tabs` 代码。

## 安装

要求：Herdr App 0.1.20、Node.js 20+、`git`。安装器不下载代码，只复制本仓库
中的文件。

```sh
cd herdr-workbench
npm test
npm run check
node maintenance/check-mods.mjs --rehearse   # 需要 herdr-app

node tools/install.mjs --dry-run
node tools/install.mjs --layout-name workbench
```

默认**非破坏性**：

- 同名 Layout 不覆盖，安装中止。
- 同名 Mod 目录不覆盖；使用 `--on-conflict rename` 安装带命名空间的副本，
  并自动改写 Layout 引用。
- 不修改现有 `keys.json`、`mods/`、Layout 和个人设置。
- 仅当 `layout:<name>` 不存在时添加该快捷键段；`--skip-keys` 可完全跳过。
- 检测到 Go 时从 Apache-2.0 源码编译 Branch PR helper；`--no-build` 可跳过。
- 写入前先在暂存目录运行 `herdr-app check`。

常用参数：

```text
--app-home DIR       Herdr 配置目录（默认 $HERDR_APP_HOME 或 ~/.config/herdr-app）
--layout-name NAME   安装为 NAME（默认 workbench）
--dry-run            只打印计划，不写入
--on-conflict MODE   abort（默认）或 rename
--skip-keys          不添加快捷键段
--no-check           跳过 herdr-app check（不推荐）
--no-build           不编译 Branch PR helper
--create-home        配置目录不存在时创建
```

在不影响现有配置的临时目录中试装：

```sh
tmp=$(mktemp -d)
HERDR_APP_HOME="$tmp" herdr-app --version
node tools/install.mjs --app-home "$tmp" --create-home --layout-name workbench-test
HERDR_APP_HOME="$tmp" herdr-app check
```

打开 Herdr，选择 `workbench` Layout，再运行一次 `herdr-app check`。若快捷键
没有立即生效，重启 Herdr。

## 更新与卸载

```sh
node maintenance/check-mods.mjs --updates   # 可选：联网检查上游 HEAD
node tools/update.mjs                       # 默认预演
node tools/update.mjs --apply               # 备份、只更新匹配文件、验证
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

`update` 默认拒绝覆盖安装后被编辑过的 Mod，除非使用 `--force`。`uninstall`
只删除安装记录中的文件，默认把备份放在状态目录，并把快捷键段恢复到安装前。
`--no-backup` 跳过备份，`--force` 连同已编辑文件一起删除。

状态和备份位于 `$XDG_STATE_HOME/herdr-workbench`（或
`~/.local/state/herdr-workbench`），不写入 Herdr 配置目录。

## 目录结构

```text
layouts/workbench.json          Gallery 用 Layout
mods/                           11 个 Mod 源码
keys.snippet.json               6 个 Layout 快捷键
config/settings.example.json    最小设置示例
config/keys.reference.json      实际参考快捷键（不全局安装）
config/settings.reference.json  实际参考设置
maintenance/
  mods-manifest.json            Mod、许可证、上游、改动、完整性
  upstream-lock.json            精确上游 commit / 基线
  check-mods.mjs                一致性与预演检查
  refresh-integrity.mjs         有意修改后刷新哈希
  patches/                      维护补丁
  patches/upstream/             相对上游的逐 Mod diff
  sheet-tabs-omp/               基线与完整 diff
third_party/                    上游许可证与 NOTICE 原文
tools/                          install / update / uninstall / privacy
tests/                          Node 测试
docs/                           兼容性、维护、回滚、隐私
```

## 隐私

仓库不包含认证信息、Token、Agent 会话记录、缓存、运行时状态、真实项目数据或
本机专属家目录路径。预览图使用演示仓库和临时 Herdr 配置；截图中的项目和 Agent
名称均为虚构示例。

发布前或新增文件后运行：

```sh
npm run privacy
node tools/privacy-scan.mjs --history
```

扫描器只是辅助检查，会跳过二进制文件且不对截图做 OCR；请人工检查
`preview.png` 和任何新图片。详见 [docs/PRIVACY.md](docs/PRIVACY.md)。

## 兼容性

已在 Linux x86_64、Herdr App 0.1.20、Node 24.18.0、Go 1.27.4、`gh` 2.106.1、
OMP 19.4.4 上验证。安装/卸载测试使用假的 `herdr-app`，Mod 预演使用真实的
0.1.20 二进制。macOS、Windows/WSL、其他 Herdr 版本，以及无 OMP/`gh`/字体的
运行时降级路径**尚未验证**。

详见 [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)。

## Repository Health 的独立发布能力

`mods/repository-health` 是自包含的：只导入 `gpui-kit`、`gpui-base` 和
`herdr`，不导入其他 Workbench Mod，快照使用独立键
`repository-health.snapshots`。它可以单独安装，未来可迁移为独立 Gallery Mod，
无需长期维护两份源码。详见
[docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md)。

## 许可证

本项目原创代码与文档为 Apache-2.0。第三方 Mod 保留各自许可证和版权；根目录
`LICENSE` 不覆盖第三方代码。再分发前请阅读
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。无许可证的 OMP auto-tabs
仅作为行为参考，未包含其代码。

## 发布状态

当前仅为本地 v0.1.0：没有远程仓库、没有推送、没有 Gallery Topic。公开发布前
仍需处理：

- 尚未核对 Gallery 最新提交规则和审核流程。
- macOS、Windows/WSL 和 0.1.20 以外的 Herdr 版本未测试。
- 无 OMP、无 `gh`、无字体的降级逻辑已实现，但尚未在干净机器上端到端验证。
- 上游 `t3-inbox` 的 Apache-2.0 文本没有具名版权所有者；保留原文，发布前如需
  额外声明应与上游确认。
- Branch PR helper 为可选编译，需在发布平台验证。

经明确确认后的最小发布步骤：

1. 重新核对 Gallery 要求与许可证/NOTICE 集合。
2. 添加公开远程，推送初始提交和 `v0.1.0` 标签。
3. 在干净检出中运行 `npm test`、`npm run check`、
   `node maintenance/check-mods.mjs --rehearse`、`npm run privacy`。
4. 在干净机器上分别验证有/无 OMP、`gh`、字体的全新安装。
5. Layout、`RECIPE.md`、`preview.png` 通过 Gallery 自身校验后，才添加 Topic。

## 文档

- [RECIPE.md](RECIPE.md) — Gallery 安装与验收配方
- [CHANGELOG.md](CHANGELOG.md)
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)
- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- [docs/ROLLBACK.md](docs/ROLLBACK.md)
- [docs/PRIVACY.md](docs/PRIVACY.md)
- [docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md)
