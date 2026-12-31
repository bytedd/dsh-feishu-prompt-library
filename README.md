# 飞书云词库

[简体中文](README.md) | [English](README.en.md) | [npm](https://www.npmjs.com/package/dsh-feishu-prompt-library) | [反馈](https://github.com/bytedd/dsh-feishu-prompt-library/issues)

[![npm version](https://img.shields.io/npm/v/dsh-feishu-prompt-library.svg)](https://www.npmjs.com/package/dsh-feishu-prompt-library)
[![CI](https://github.com/bytedd/dsh-feishu-prompt-library/actions/workflows/ci.yml/badge.svg)](https://github.com/bytedd/dsh-feishu-prompt-library/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/bytedd/dsh-feishu-prompt-library.svg)](LICENSE)

**在 DSH 里像搜索代码一样搜索提示词：直接复制回模型，修改后自动同步飞书/Lark 多维表格。**

本地优先，离线也能完整使用；网页、视频和图片链接可以整理成可编辑的提示词草稿。

![飞书云词库界面](docs/images/feishu-prompt-library-preview.png)

![飞书云词库功能演示](docs/images/demo-overview.gif)

## 三步开始

1. 安装插件：

```bash
dsh plugin --profile desktop add dsh-feishu-prompt-library
```

2. 完全退出并重新打开 DSH。
3. 点击左侧栏「飞书云词库」。不配置飞书也能直接使用本地词库；如需自定义 AI 自动命名与整理所用的模型，可在 DSH 的辅助模型设置里为 **「飞书云词库 AI」** 指定模型。

macOS 如果找不到 `dsh`，请使用[完整安装命令](#macos)；升级第三方插件时需先卸载再重新安装（不会影响本地数据），详见[更新插件](#更新插件)。

## 三个最常用的场景

| 场景 | 操作 | 结果 |
|---|---|---|
| 找到并立即使用 | `⌘ K` / `Ctrl K` 搜索，点击「复制」 | 不离开 DSH，格式原样复制回模型 |
| 随手沉淀 AI 使用经验 | 切换到「使用手记」或执行 `/save-note <经验> #标签` | 轻量卡片记录、置顶、按标签检索，并可一键转为提示词 |
| 从内容中沉淀提示词 | `/organize-prompt <文章、视频或图片链接>` | 生成可编辑草稿，确认后保存 |
| 给提示词与手记做云端镜像 | 关联或新建飞书 Base | 目录与「使用手记」自动分表同步，覆写前自动保留双向灾备快照 |

## 为什么用它

普通收藏夹只完成“存起来”。真正影响使用的是接下来几件事：

| 你的问题 | 飞书云词库的做法 |
|---|---|
| 用的时候找不到 | 在 DSH 侧栏直接搜索标题、正文和标签 |
| 复制后格式被破坏 | 正文原样保存，支持换行、空行、空格和 Tab |
| 提示词只在一台电脑 | 本地 `store.json` 优先，同时镜像到飞书 Base |
| 只有链接和原文 | 识别文字、网页、图片链接和视频页面，生成待确认草稿 |
| 担心同步拖慢页面 | 本地立即生效，飞书检测和同步在后台执行 |

## 从链接整理提示词

粘贴文章、视频或图片链接后，插件会识别内容，生成标题、分组、标签和提示词正文。你先检查修改，确认后才会保存并同步。

```text
/organize-prompt https://example.com/article
```

当前支持文字、网页、图片链接和视频页面分析；读取公开视频字幕时，本机需要可选安装 `yt-dlp`。设计详情见[智能导入设计文档](docs/superpowers/specs/2026-11-29-smart-prompt-import-design.md)。

## 精确保存已有提示词

完整提示词本身不等于“要保存到词库”。插件用明确指令避免误存普通聊天：

| 输入方式 | 插件行为 |
|---|---|
| `/save-prompt` + 元数据 + 正文 | 精确解析，正文原样带入，等待确认 |
| `/organize-prompt` + 文字或链接 | AI 分析数据源并生成提示词草稿 |
| 普通完整提示词，无触发指令 | 作为正常聊天发送，不自动保存 |
| `/save-prompt` | 确定性触发，不依赖模型判断 |

```text
/save-prompt
标题：代码变更风险审查
分组：研发效率
标签：代码评审, 研发
---
你是一名资深代码审查工程师。输入是一段代码 diff。

请按以下顺序输出：
1. 阻塞问题：可能导致故障、数据损坏或安全风险的问题。
2. 非阻塞建议：可维护性、性能和可读性改进。
3. 测试缺口：缺少的关键测试场景。
4. 总体判断：可以合并、修改后合并或拒绝合并。
```

插件会解析标题、分组和标签，把 `---` 后的正文原样带入确认面板。精确模式不会调用 AI 改写正文。`/save-prompt` 和 `/organize-prompt` 执行后都会先打开确认面板，只有确认后才会写入本地词库和飞书。

## 核心能力

- **即时打开**：点击侧栏后先读本地数据，飞书检测和同步在后台执行。
- **双工作区与统一卡片 UI**：侧栏顶部固定双入口，一键在「提示词」与「使用手记」间无感切换；两侧采用统一的多列等高网格卡片与对齐的底部快捷输入区，支持独立目录、未分类虚拟分组（仅存在未分类条目时显示）、`#标签` 自动提取、置顶、`/save-note` 快捷记录与一键转为提示词，并自动同步到飞书保留数据表「使用手记」。
- **DSH 0.4.0 共享辅助 AI 模型**：全项目共用一个 DSH 辅助模型配置项（**「飞书云词库 AI」**），统一驱动提示词与随手记留空保存时的 AI 自动生成标题与分类、`/save-note` 自动命名归类以及 `/organize-prompt` 智能整理；未配置辅助模型时自动退化到默认可用模型；网络异常或模型额度不足导致失败时弹窗提示原因，并按未设置标题和分类保存，不会静默丢数据。
- **格式保真**：编辑、新建和快速收藏都不改写正文格式；底部快捷输入区提供更大的正文编辑空间。
- **草稿恢复**：提示词与手记的底部快速输入区分别自动保存未完成草稿；切换插件、应用或刷新后可继续输入，正式保存成功后自动清除。
- **快捷操作**：复制直接可见；提示词与手记均支持双击卡片编辑；删除需要二次确认。
- **本地优先**：本地 `store.json` 是主要工作副本，离线也能完整使用。
- **飞书同步**：支持已有 Base 或新建并切换同步表。
- **双向灾备与防误删**：常规写入备份、本地覆写前快照（`overwrite-backup.*.json`）与远端覆写前快照（`remote-backup.*.json`）各自独立滚动保留最多 3 份；自动同步拦截空库清空远端；支持在「设置 → 灾备快照」一键恢复到本地。
- **跨平台与自适应布局**：支持 macOS、Windows、Linux、深浅色、窄面板和系统字体放大。

## 安装

### 从 npm 安装（推荐）

`dsh-feishu-prompt-library` 已发布到 [npm](https://www.npmjs.com/package/dsh-feishu-prompt-library)。安装前请确认 DSH 和 Node.js 满足下方[环境要求](#环境要求)。飞书同步需要额外安装 `lark-cli`，但本地词库功能不依赖它。

#### 1. 安装插件

以下命令会从 npm 安装最新版本。如果需要锁定版本，可以在包名后添加 `@<版本号>`。

<a id="macos"></a>

macOS：

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop \
  add dsh-feishu-prompt-library
```

Linux：

```bash
dsh plugin --profile desktop add dsh-feishu-prompt-library
```

Windows PowerShell：

```powershell
dsh plugin --profile desktop add dsh-feishu-prompt-library
```

如果系统提示找不到 `dsh`，macOS 请使用上面的完整路径；Linux 和 Windows 请确认 DSH CLI 已加入 `PATH`。

#### 2. 重启 DSH

安装完成后，请**完全退出并重新打开 DSH**。只在页面内刷新不会重新加载新安装的插件。

#### 3. 验证安装

重启后，DSH 左侧栏应出现「飞书云词库」入口。点击后能看到「全部提示词」、本地目录和提示词列表，即表示插件加载成功。

首次使用时，可以完全不配置飞书，直接创建和整理本地提示词。需要跨设备同步时，再按照下方「配置飞书」安装并登录 `lark-cli`。

#### 更新插件

DSH 升级第三方插件需先卸载旧版再安装新版（**卸载不会删除 `~/.dsh/feishu-prompt-library/` 中的本地词库、手记和备份**）：

- **界面方式**：在 DSH「插件」列表先卸载「飞书云词库」，再点击「添加插件」输入 `dsh-feishu-prompt-library@latest`（新版本刚发布若镜像源尚未同步，可将安装源切换为 npm 官方源）。
- **终端方式（macOS）**：

```bash
npm_config_registry=https://registry.npmjs.org "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop remove dsh-feishu-prompt-library && npm_config_registry=https://registry.npmjs.org "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add dsh-feishu-prompt-library@latest
```

Linux / Windows 将命令中的 DSH 完整路径替换为 `dsh` 即可。更新完成后**完全退出并重新打开 DSH**。

#### 卸载插件

```bash
dsh plugin --profile desktop remove dsh-feishu-prompt-library
```

卸载插件不会删除 `~/.dsh/feishu-prompt-library/` 中的本地词库和备份。

### 从本地源码安装

先把当前源码目录安装到 DSH：

macOS：

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop \
  add link:/absolute/path/to/dsh-feishu-prompt-library
```

Linux：

```bash
dsh plugin --profile desktop \
  add link:/absolute/path/to/dsh-feishu-prompt-library
```

Windows PowerShell：

```powershell
dsh plugin --profile desktop add "link:C:\absolute\path\to\dsh-feishu-prompt-library"
```

安装后重启 DSH，左侧栏会出现「飞书云词库」。

### 环境要求

- DSH `>= 0.4.0`
- Node.js `^22.19.0 || >=24.0.0`
- 飞书同步需要 `lark-cli`，并支持 `base` 命令

未安装 `lark-cli` 时，本地词库功能仍可完整使用。

## 配置飞书

安装并登录飞书 CLI：

```bash
npm install -g @larksuite/cli
lark-cli auth login --recommend
```

在插件设置中：

1. 粘贴已有飞书 Base 链接，点击「关联」。插件会先只读探查远端并弹出确认框，说明本地与远端的条数，由你选择「合并」或「用远端覆盖本地」，也可以取消（详见下方[关联方式](#关联方式合并或用远端覆盖本地)）。
2. 或点击「新建并切换同步表」，创建新的远程 Base 并切换后续同步目标。

同步采用「一个目录一张表」的结构：每个提示词目录会对应 Base 中的一张同名数据表；没有目录的提示词进入「未分类」表。目录改名时表名会同步修改，目录删除后其中的提示词会先迁移到「未分类」表，再删除原目录表。

远程表字段会自动检查并补齐：

| 字段 | 类型 |
|---|---|
| 标题 | 文本 |
| 正文 | 文本 |
| 分类 | 文本 |
| 标签 | 文本 |
| 提示词ID | 文本 |
| 更新时间 | 文本 |
| 已删除 | 复选框 |

### 关联方式：合并或用远端覆盖本地

点击「关联」后不会立刻写入，而是先弹窗说明本地与远端的条数，并给出三种选择：

| 选择 | 行为 |
|---|---|
| 合并 | 现有行为：远端记录拉回本地，本地记录推送到远端。 |
| 用远端覆盖本地 | 只改本地：关联成功后本地词库与远端完全一致，不向远端写入任何内容，也不改远端结构。 |
| 取消 | 不做任何改动。 |

「用远端覆盖本地」的细节：

- 覆盖前先把当前 `store.json` 另存为 `overwrite-backup.<时间>.json`（与 `store.*.json` 独立滚动，最多保留 3 份，可在「设置 → 灾备快照」一键恢复）；备份失败时直接放弃覆盖，本地数据不动。
- 本地独有的提示词会先备份再移除；本地与远端同 ID 的提示词以远端内容为准。
- 覆盖不会补字段、不会建表或改名、不会新增/更新/删除远端记录，也不会触发一次同步；覆盖后的下一次同步是空操作。
- 目录按远端数据表重建：每张表对应一个同名目录，未分类记录进入「未分类」表。

覆盖不可用的情况（此时按钮禁用并说明原因，本地数据和远端配置都不变，仍可选择「合并」或「取消」）：

- 远端读取失败：数据表、字段或记录读不到。
- 远端不是标准词库结构：缺少标准字段、表名为空或重复、提示词ID 重复、存在标记为「已删除」的记录、记录的「分类」与所在表名不一致、未分类记录不在「未分类」表里。

自定义 `lark-cli` 路径：

```bash
export FEISHU_PROMPT_LIBRARY_CLI=/absolute/path/to/lark-cli
```

Windows PowerShell：

```powershell
$env:FEISHU_PROMPT_LIBRARY_CLI = "C:\path\to\lark-cli.exe"
```

## 数据与同步

本地数据目录：

```text
~/.dsh/feishu-prompt-library/store.json
```

Windows：

```text
%USERPROFILE%\.dsh\feishu-prompt-library\store.json
```

备份目录：

```text
~/.dsh/feishu-prompt-library/backups/store.<时间>.json
```

发生整体覆盖或批量删除前，双向灾备快照写在同一备份目录（各独立滚动保留最多 3 份，可在「设置 → 灾备快照」查看并一键恢复到本地）：

```text
~/.dsh/feishu-prompt-library/backups/overwrite-backup.<时间>.json  # 远端覆盖本地前
~/.dsh/feishu-prompt-library/backups/remote-backup.<时间>.json     # 本地删除/覆盖远端前
```

可在插件「设置 → 偏好 → 备份目录」中改为任意可写的绝对路径。三类备份会一并迁移到新目录并各自保留最新 3 份；点击「打开目录」可直接用系统文件管理器查看实际生效的备份目录。

同步规则：

- 本地 `store.json` 是主要工作副本。
- 每次写入前保存上一版本，备份按时间排序，最多保留 3 份。
- `store.json` 无法解析时，会先隔离损坏文件，再从最新有效备份恢复。
- 使用「提示词ID」对齐本地与远程记录。
- 每个目录独立写入一张同名的飞书数据表，未分类内容写入「未分类」表。
- 首次关联旧的单表 Base 时，会先创建各目录表并迁移记录；迁移成功后自动删除旧的「提示词」混合表。
- 关联时可以选择「用远端覆盖本地」：只改本地、不写远端，本地独有内容先备份再移除；远端读取失败或不是标准词库结构时该选项不可用。
- 更新时间较新的版本获胜。
- 「设置 → 通用偏好 → 本地与远端自动同步」统一控制双向自动同步。打开/切回插件、窗口重新聚焦或页面重新可见时检查远端变更；本地保存、导入、删除、置顶及目录变更也会触发同步，连续修改会合并。
- 关闭后正常保存本地数据，并取消等待中的自动同步。已经开始的同步会正常完成，仍可手动立即同步、合并关联或新建同步表。
- 如果远程记录被全部删除，下次打开插件会自动把当前本地词库重新同步到远程。
- 如果远程表还有其他记录，而某条已同步记录被单独删除，该删除会同步回本地，不会重新创建。
- 如果只有某个目录的数据表被删除，会自动重建该目录表并从本地恢复提示词，不会删除本地目录内容。
- 远端记录会分页读取到 `has_more=false`；分页信息、数据版本或 NDJSON 内容不完整时会中止同步，不执行删除推断。
- 如果整个远程飞书 Base 已被删除，下次打开插件会自动新建 Base、切换同步目标，并把本地词库全量写入新 Base。
- 每次同步都会在本地留一条记录：完成时间、触发原因（打开面板、保存/删除提示词、分组操作、手动同步、关联或新建多维表格）、是否有变化以及新建/更新/删除的条数，失败时还会记录错误信息。最多保留最近 100 条，可在「设置 → 同步记录」查看；累计同步次数不受该上限影响。
- 创建和更新会按 200 条一批执行，超过 200 条也不会静默遗漏。
- 两个底部快速输入区的未完成草稿只保存在当前 Web 客户端的 `localStorage`，不写入 `store.json`，不触发飞书同步；只有正式保存成功后才清除。
- pending 导入草稿只保存在内存中，用户确认前不落盘，也不触发飞书同步。

## 快捷键

| 操作 | macOS | Windows / Linux |
|---|---|---|
| 搜索 | `⌘ K` | `Ctrl K` |
| 快速收藏保存 | `⌘ Enter` | `Ctrl Enter` |
| 编辑抽屉保存 | `⌘ S` | `Ctrl S` |
| 关闭弹层 | `Esc` | `Esc` |

## 跨平台

- 使用 `node:path` 和平台路径分隔符。
- Windows 查找原生 `lark-cli.exe` 和 npm 包内二进制，不通过 shell 执行 `.cmd` shim。
- macOS 支持 Homebrew 常见路径。
- Linux 支持 `~/.local/bin`、`~/.larksuite/bin` 和 `PATH`。
- 鼠标、键盘和触摸均可使用。
- 支持系统深色模式和 `prefers-reduced-motion`。
- CI 会在 Ubuntu、macOS 和 Windows 上执行单元测试、语法检查、打包检查与依赖审计。

## DSH 插件声明

| 项目 | 声明 |
|---|---|
| npm 包 | `dsh-feishu-prompt-library` |
| DSH Bundle | `dsh.bundle.patch = ./cordis.patch.yml` |
| Manifest | `dsh.manifestVersion = 1` |
| Host 插件 | `lib/index.js`，导出 `name`、`inject`、`apply` |
| Web Client | `./client` 导出，`dsh.client.platform = web` |
| 左侧栏入口 | `sidebar.panellist` |
| 主页面 | `main` slot |
| Bundle 行 | `feishu-prompt-library`、`auxiliary-model-feishu-prompt-library`（`@deepseek-ai/dsh-auxiliary-model/slot`） |
| Host API | `/feishu-prompt-library/api` |
| 支持平台 | macOS、Windows、Linux |

插件详情见 [中文 DETAIL](docs/DETAIL.zh.md) 和 [English DETAIL](docs/DETAIL.en.md)。

## 开发

插件使用原生 ESM Host（`lib/`）与模块化 Web Client 源码（`src/client/`）；修改 `src/client/` 后通过 `npm run build:client` 重新生成 `lib/client.js`：

```bash
npm run build:client
npm test
npm run check
npm pack --dry-run
```

真实 DSH 浏览器测试需要本地 DSH 实例：

```bash
PLAYWRIGHT_MODULE=/path/to/playwright/package.json \
DSH_WEB_URL=http://127.0.0.1:3100/?token=... \
node test/e2e-live.mjs
```

真实 Chromium 布局回归覆盖紧凑窗口、窄面板和 200% 字体放大：

```bash
CHROMIUM_PATH=/path/to/chromium \
node --test test/responsive-layout.test.js
```

未设置 `CHROMIUM_PATH` 时，普通 `npm test` 会跳过该项，其他单元与渲染测试仍会执行。

目录结构：

```text
dsh-feishu-prompt-library/
├── lib/index.js              # Host：本地存储、CLI、飞书 Base API 与共享辅助模型接入
├── lib/llm-utils.js          # DSH 0.4.0 共享辅助模型槽位与调用封装
├── lib/client.js             # Web：构建后的客户端产物（由 src/client/ 生成）
├── lib/import-*.js           # 智能导入：草稿、数据源与模型整理
├── src/client/               # Web 源码：React 组件、API 与统一样式表
├── scripts/                  # 客户端构建、跨平台测试与语法扫描
├── locale/                   # 中英文元数据
├── docs/                     # 插件详情、交互图和设计文档
├── test/                     # 回归测试
├── market/index.example.json # 自托管插件索引模板
├── cordis.patch.yml          # DSH bundle patch
├── icon.svg
├── LICENSE
└── README.md
```

发布到 npm：

```bash
npm publish --access public
```

发布前 `prepack` 会运行测试和语法检查。自定义插件索引格式见 [market/index.example.json](market/index.example.json)。

## 已知限制

- 飞书同步依赖本机 `lark-cli` 的权限和网络状态。
- 「用远端覆盖本地」要求远端是标准词库结构；Base 里混有不属于词库的数据表时覆盖会被禁用，只能选择「合并」。
- 多人同时编辑同一条记录时，以较新的更新时间为准。
- 删除会同时删除本地和对应远程记录，并要求二次确认。
- 视频字幕依赖可选的 `yt-dlp`；未安装时会退化为视频标题和简介，并在确认页提示。
- 自然语言 skill 自动触发尚未实现，目前请使用 `/save-prompt` 或 `/organize-prompt`。
- 真实飞书权限、网络状态和模型质量依赖用户本机环境，CI 使用模拟 CLI 覆盖协议行为。

## License

MIT
