# 飞书云词库 DSH 插件

## 插件定位

`dsh-plugin-feishu-prompt-library` 是一个同时提供 Host 与 Web Client 的 DSH 插件包。

它向 DSH 增加：

- 左侧栏「飞书云词库」入口。
- 一个完整的提示词库主面板。
- 本地提示词存储、目录、标签和编辑能力。
- 通过本机 `lark-cli` 与飞书多维表格双向同步的能力。

## DSH 声明

| 声明 | 文件 | 作用 |
|---|---|---|
| DSH Bundle | `package.json` → `dsh.bundle` | 让 DSH 将包视为可组合的 profile bundle |
| Manifest Version | `package.json` → `dsh.manifestVersion` | 使用 DSH manifest 格式版本 1 |
| Host 入口 | `main` / `exports["."]` | 加载 `lib/index.js` |
| Web Client 入口 | `exports["./client"]` + `dsh.client` | 在 Web 客户端加载 `lib/client.js` |
| Bundle Patch | `cordis.patch.yml` | 注册 Host 插件行 `feishu-prompt-library` |
| 支持平台 | `dsh.bundle.platforms` | macOS、Linux、Windows |
| 插件市场元数据 | `locale/zh.json`、`locale/en.json` | 提供市场标题、简介和详情文件 |

## Host 能力

Host 入口导出：

```js
export const name = 'feishu-prompt-library'
export const inject = ['webServer']
export function apply(ctx, config)
```

Host 负责：

- 读取和原子写入 `~/.dsh/feishu-prompt-library/store.json`。
- 注册 `/feishu-prompt-library/api` 同源 JSON API。
- 检测 `lark-cli`、登录状态和飞书 Base 链接。
- 关联已有 Base，或创建并切换到新的 Base。
- 拉取、创建、更新和删除远程记录。
- 自动迁移旧版 `~/.dsh/prompt-vault/store.json`。

## Web Client 能力

Client 入口使用 DSH 的 `window.__ModuleLoader__` classic-script 格式，导出：

```js
exports.apply = apply
exports.inject = ['slots']
exports.name = 'feishu-prompt-library'
```

Client 向 DSH 注册：

- `sidebar.panellist`：左侧栏入口。
- `main`：完整提示词库页面。

页面提供搜索、目录、排序、卡片编辑、复制、删除确认、快速收藏、设置和同步状态。

## 数据与隐私

- 提示词默认保存在本机。
- 只有用户安装并登录 `lark-cli`，且关联 Base 后，内容才会同步到飞书。
- 外部链接只允许 `http:` 和 `https:`。
- 删除操作需要二次确认。
- 本地 API 只接受同源请求。

## 兼容性

- DSH `>= 0.2.2-rc.1`
- Node.js `^22.19.0 || >=24.0.0`
- macOS、Windows、Linux
- 可选的 `@larksuite/cli`
