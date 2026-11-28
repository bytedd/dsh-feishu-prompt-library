# 飞书云词库

## 云端保存，随时随地管理查看使用你的提示词

**新增、编辑或删除提示词后，自动更新飞书多维表格。**  
本地页面立即生效，同步在后台完成，不需要手动导入、导出或等待。

![提示词自动同步到飞书多维表格](docs/images/cloud-sync-flow.png)

## 一键自动整理各种网页、视频中的提示词到你的词库

**不用自己想提示词结构。** 粘贴网页、视频或图片链接后，「飞书云词库」会识别内容、生成标题、分组、标签和提示词正文；你先检查修改，确认后才会保存并同步。

![自动整理提示词后保存](docs/images/smart-import-flow.png)

> 当前状态：交互和架构设计已完成，功能开发中。  
> 设计详情见 [智能导入设计文档](docs/superpowers/specs/2026-11-29-smart-prompt-import-design.md)。

## 建议用法：模糊输入和精确输入

「飞书云词库」适合沉淀两类内容：

- **模糊输入**：只有一段随手记录、一个链接或一句需求，适合交给智能整理补全结构。
- **精确输入**：已经明确角色、输入、步骤、输出格式和约束，适合直接保存成团队模板。

两类提示词确认保存后都会进入本地词库，并自动同步到飞书多维表格。

### 示例一：从模糊文字整理成可复用提示词

你只需要输入：

```text
帮我把网页里的内容整理成提示词，以后遇到类似文章可以继续用。
```

智能整理可以生成并等待你确认：

```text
标题：网页核心观点分析
分组：内容创作

你是一名严谨的内容研究员。请阅读输入网页，完成以下任务：
1. 用一句话概括文章结论。
2. 提取 3–5 个核心观点，每个观点附原文依据。
3. 区分事实、作者判断和未证实信息。
4. 输出可执行的后续行动建议。

如果正文无法读取，只说明缺少哪些内容，不要自行补写。
```

### 示例二：直接保存精确模板

```text
标题：代码变更风险审查
分组：研发效率

你是一名资深代码审查工程师。输入是一段代码 diff。

请按以下顺序输出：
1. 阻塞问题：可能导致故障、数据损坏或安全风险的问题。
2. 非阻塞建议：可维护性、性能和可读性改进。
3. 测试缺口：缺少的关键测试场景。
4. 总体判断：可以合并、修改后合并或拒绝合并。

要求：
- 只评价输入中实际存在的代码。
- 每个问题说明原因和影响范围。
- 不讨论与 diff 无关的重构。
```

### 适合沉淀的场景

| 场景 | 推荐输入方式 | 建议保存为 |
|---|---|---|
| 网页、公众号、长文 | 粘贴链接，让智能整理提取正文 | 文章分析、观点提炼、事实核查提示词 |
| 视频、访谈、课程 | 粘贴视频链接和字幕；无字幕时补充文字 | 字幕总结、访谈洞察、行动项提取 |
| 周报、会议、产品文档 | 粘贴原始文字，让智能整理移除临时信息 | 固定格式写作、会议纪要、决策分析模板 |
| 代码评审、SQL、事故复盘 | 直接粘贴已经明确的规则和输出格式 | 团队研发规范与审查模板 |

## 它解决什么问题

普通收藏夹只能把提示词“存起来”。真正困难的是：

- 找到之后能不能立即打开并复制。
- 复制回模型时，换行、Tab、空行和缩进会不会丢失。
- 换设备后，提示词是否仍然可用。
- 看到一篇好文章、一个视频或一张图片时，能不能快速沉淀成自己的提示词。

「飞书云词库」分别处理这四件事：

| 你的问题 | 飞书云词库的做法 |
|---|---|
| 打开插件太慢 | 本地状态立即展示，飞书检测和同步在后台执行 |
| 提示词格式容易坏 | 正文原样保存，支持换行、空行、空格和 Tab |
| 提示词只存在一台电脑 | 本地优先，自动镜像到飞书 Base |
| 只有原文，没有提示词 | 正在实现智能分析、结构化整理和人工确认流程 |

## 现有核心能力

- **即时打开**：点击侧栏后先读本地数据，实测约 100ms 显示页面。
- **格式保真**：编辑、新建和快速收藏都不改写正文格式。
- **低误触编辑**：复制和编辑直接可见，删除收在右下角 `⋯` 菜单并二次确认。
- **快速收藏**：打开后直接聚焦正文；空白内容点击其他区域会自动收起。
- **本地优先**：本地 `store.json` 是主要工作副本，离线也能完整使用。
- **飞书同步**：支持已有 Base 或新建并切换同步表，检测与同步不阻塞页面。
- **跨平台**：支持 macOS、Windows、Linux，以及深浅色和窄窗口布局。

## 安装

### 本地试用

先把当前源码目录安装到 DSH：

macOS：

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop \
  add link:/absolute/path/to/dsh-plugin-feishu-prompt-library
```

Linux：

```bash
dsh plugin --profile desktop \
  add link:/absolute/path/to/dsh-plugin-feishu-prompt-library
```

Windows PowerShell：

```powershell
dsh plugin --profile desktop add "link:C:\absolute\path\to\dsh-plugin-feishu-prompt-library"
```

安装后重启 DSH，左侧栏会出现「飞书云词库」。

如果已安装旧版 `dsh-plugin-prompt-vault`，请先停用旧版，避免两个入口同时修改同一份数据或远程表。新版首次启动会自动迁移旧数据。

### 环境要求

- DSH `>= 0.2.2-rc.1`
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

1. 粘贴已有飞书 Base 链接，点击「关联」。
2. 或点击「新建并切换同步表」，创建新的远程 Base 并切换后续同步目标。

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

自定义 `lark-cli` 路径：

```bash
export FEISHU_PROMPT_LIBRARY_CLI=/absolute/path/to/lark-cli
```

Windows PowerShell：

```powershell
$env:FEISHU_PROMPT_LIBRARY_CLI = "C:\path\to\lark-cli.exe"
```

插件也兼容 `FEISHU_PROMPT_VAULT_CLI`、`PROMPT_VAULT_PRO_CLI` 和 `PROMPT_VAULT_CLI`。

## 数据与同步

本地数据目录：

```text
~/.dsh/feishu-prompt-library/store.json
```

同步规则：

- 本地 `store.json` 是主要工作副本。
- 使用「提示词ID」对齐本地与远程记录。
- 更新时间较新的版本获胜。
- 新建、编辑和删除后按偏好自动同步。
- 如果远程记录被全部删除，下次打开插件会自动把当前本地词库重新同步到远程。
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

## DSH 插件声明

| 项目 | 声明 |
|---|---|
| npm 包 | `dsh-plugin-feishu-prompt-library` |
| DSH Bundle | `dsh.bundle.patch = ./cordis.patch.yml` |
| Manifest | `dsh.manifestVersion = 1` |
| Host 插件 | `lib/index.js`，导出 `name`、`inject`、`apply` |
| Web Client | `./client` 导出，`dsh.client.platform = web` |
| 左侧栏入口 | `sidebar.panellist` |
| 主页面 | `main` slot |
| Bundle 行 | `feishu-prompt-library` |
| Host API | `/feishu-prompt-library/api` |
| 支持平台 | macOS、Windows、Linux |

插件详情见 [中文 DETAIL](docs/DETAIL.zh.md) 和 [English DETAIL](docs/DETAIL.en.md)。

## 开发

插件使用原生 ESM Host 和 classic-script Web Client，无需构建步骤。

```bash
npm test
npm run check
npm pack --dry-run
```

目录结构：

```text
dsh-plugin-feishu-prompt-library/
├── lib/index.js              # Host：本地存储、CLI、飞书 Base API
├── lib/client.js             # Web：React 页面与交互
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
- 多人同时编辑同一条记录时，以较新的更新时间为准。
- 删除会同时删除本地和对应远程记录，并要求二次确认。
- 智能导入目前处于设计和实现阶段，尚不能作为已发布能力使用。

## License

MIT
