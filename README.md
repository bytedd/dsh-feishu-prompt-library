# 我的词库（Feishu Prompt Library）

DSH 生产级提示词库插件。它把常用提示词保存在本机，维护目录与标签，并在飞书登录可用时自动同步到飞书多维表格。

支持 macOS、Windows 和 Linux。界面还提供深色模式、窄窗口布局、键盘操作、触摸友好的操作入口和统一的自定义下拉菜单。

![Feishu Prompt Library 界面预览](docs/images/feishu-prompt-library-preview.png)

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

本地版插件详情见 [中文 DETAIL](docs/DETAIL.zh.md) 和 [English DETAIL](docs/DETAIL.en.md)。

## 功能

- 独立的「全部提示词」总览与「我的目录」分组。
- 卡片内直接复制、编辑；删除集中在右下角 `⋯` 菜单，避免误触。
- 快速收藏会展开并直接聚焦正文。未输入标题、正文或标签时，点击其他区域会自动收起。
- 编辑抽屉支持标题、目录、标签和正文编辑。
- 正文完整保留换行、连续空行、首尾空白和 Tab；标题生成只读取内容，不改写保存结果。
- 卡片预览支持 `pre-wrap` 和两个字符宽度的 Tab 显示。
- 分类及排序使用自定义下拉菜单，不受系统原生蓝色选中样式影响。
- 自动检测飞书 CLI 的安装与登录状态，并提供安装、授权、重新检测入口。
- 支持关联已有飞书多维表格，或新建多维表格。
- 左下角显示总提示词数量，并可直接打开已关联的远程文档。
- macOS 使用 `⌘` 快捷键，Windows/Linux 自动使用 `Ctrl` 快捷键。
- 点击插件时只读取本地状态并立即展示页面；飞书 CLI 检测和远程同步在后台异步执行。

## 环境要求

- DSH `>= 0.2.2-rc.1`
- Node.js `^22.19.0 || >=24.0.0`
- 飞书同步需要 `lark-cli`，版本需支持 `base` 命令

未安装 `lark-cli` 时，插件仍可完整使用本地功能。

## 安装插件

先在项目中检查插件：

```bash
cd dsh-plugin-feishu-prompt-library
npm test
npm run check
npm pack --dry-run
```

然后按平台安装本地目录。把路径替换成本机绝对路径。

macOS：

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop add link:/absolute/path/to/dsh-plugin-feishu-prompt-library
```

Linux：

```bash
dsh plugin --profile desktop add link:/absolute/path/to/dsh-plugin-feishu-prompt-library
```

Windows PowerShell：

```powershell
dsh plugin --profile desktop add "link:C:\absolute\path\to\dsh-plugin-feishu-prompt-library"
```

安装后重启 DSH，左侧栏会出现「我的词库」入口。

如果已经安装了旧版 `dsh-plugin-prompt-vault`，建议先在 DSH 插件页停用旧版，再启用新版，避免两个入口同时修改同一份数据或远程表。新版第一次读取时会自动迁移旧数据，但不会删除旧插件的数据目录。

如果 CLI 没有位于常见安装位置，可显式指定可执行文件：

```bash
export FEISHU_PROMPT_LIBRARY_CLI=/absolute/path/to/lark-cli
```

Windows PowerShell：

```powershell
$env:FEISHU_PROMPT_LIBRARY_CLI = "C:\path\to\lark-cli.exe"
```

插件也会兼容早期的 `FEISHU_PROMPT_VAULT_CLI`、`PROMPT_VAULT_PRO_CLI` 和 `PROMPT_VAULT_CLI`。

## 配置飞书

安装并登录飞书 CLI：

```bash
npm install -g @larksuite/cli
lark-cli auth login --recommend
```

在插件设置中可以选择：

1. 粘贴已有飞书 Base 链接，点击「关联」。
2. 点击「新建并切换同步表」，由插件创建新的远程 Base、同步当前本地词库，并把后续自动同步切换到新表。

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

链接需要指向飞书 Base 的 `/base/` 页面。插件会优先解析链接中的 Base token 和 table ID。

## 数据与同步

本地数据目录：

```text
~/.dsh/feishu-prompt-library/store.json
```

Windows 上 `~` 指当前用户主目录。

首次启动时，如果新目录还没有数据，插件会自动读取旧版插件的：

```text
~/.dsh/prompt-vault/store.json
```

读取成功后会复制到新目录，不会删除旧文件。

同步规则：

- 本地 `store.json` 是主要工作副本。
- 使用「提示词ID」匹配本地与远程记录。
- 修改时间较新的版本获胜。
- 新建、编辑、删除后，根据设置自动同步。
- 远程删除或手动同步失败会在界面中显示状态。

## 快捷键

| 操作 | macOS | Windows / Linux |
|---|---|---|
| 搜索 | `⌘ K` | `Ctrl K` |
| 快速收藏保存 | `⌘ Enter` | `Ctrl Enter` |
| 编辑抽屉保存 | `⌘ S` | `Ctrl S` |
| 关闭弹层 | `Esc` | `Esc` |

粘贴到正文编辑区时，浏览器输入控件中的换行会按平台规范保存；插件不会执行 `trim()` 改写正文。

## 跨平台说明

- 使用 `node:path` 和平台路径分隔符进行文件与 CLI 查找。
- Windows 会检查 npm 全局目录、`PATH` 中的原生 `.exe` 和 Larksuite CLI 包内二进制；不会通过 shell 执行 `.cmd` shim。
- macOS 会检查 Homebrew 常见路径。
- Linux 会检查 `~/.local/bin`、`~/.larksuite/bin` 和 `PATH`。
- 鼠标、键盘与触摸操作均可访问目录菜单和卡片操作。
- 支持系统深色模式与 `prefers-reduced-motion`。

## 开发

插件是无需构建步骤的原生 ESM 宿主包和 classic-script 浏览器包。

```bash
npm test        # Node 内置测试
npm run check   # 检查两个入口的语法
npm pack --dry-run
```

目录结构：

```text
dsh-plugin-feishu-prompt-library/
├── lib/index.js              # Host：本地存储、CLI、飞书 Base API
├── lib/client.js             # Web：React 页面与交互
├── locale/                   # 中英文元数据
├── docs/                     # 插件详情和预览图
├── test/                     # 回归测试
├── market/index.example.json # 自托管插件索引模板
├── cordis.patch.yml          # DSH bundle patch
├── icon.svg
├── LICENSE
└── README.md
```

## 发布

### npm

```bash
npm version patch
npm publish --access public
```

包名：`dsh-plugin-feishu-prompt-library`

`prepack` 会先运行测试和语法检查。

### 自有插件索引

发布 npm 后，把 `market/index.example.json` 中的版本、`publishTimestamp`（Unix 秒）和包名同步到自己的索引，再把索引 JSON 部署到 HTTPS 地址。用户在 DSH 的「插件 → 发现 → 添加索引源」中添加该 URL。

官方插件广场目前由 DSH 官方维护；进入官方广场需要按其审核规范提交。自有索引可以直接发布和安装。

## 已知限制

- 飞书同步依赖本机 `lark-cli` 的权限和网络状态。
- 多人同时编辑同一条记录时，以较新的更新时间为准，不做字段级冲突合并。
- 删除操作会同时删除本地内容和对应的远程记录；插件会要求二次确认。
- 分类名称保存在本地，并通过正文记录中的「分类」字段同步。

## License

MIT
