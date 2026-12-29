# 飞书云词库 DSH 插件

## 插件定位

`dsh-feishu-prompt-library` 是一个同时提供 Host 与 Web Client 的 DSH 插件包。

它向 DSH 增加：

- 左侧栏「飞书云词库」入口。
- 一个完整的提示词库主面板。
- 本地提示词存储、目录、标签和编辑能力。
- 通过本机 `lark-cli` 与飞书多维表格双向同步的能力。
- 通过 `/save-prompt` 精确保存提示词。
- 通过 `/organize-prompt` 分析文字、网页、图片和视频链接并生成提示词草稿。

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
- 注册 `/feishu-prompt-library/api` 同源 JSON API；路由使用 DSH WebServer 的 `required` 准入，并只接受宿主传入的 owner Peer。
- 检测 `lark-cli`、登录状态和飞书 Base 链接。
- 关联已有 Base，或创建并切换到新的 Base。
- 拉取、创建、更新和删除远程记录。
- 注册 pending draft、分析和活动租约 API。
- 注册 `/save-prompt` 与 `/organize-prompt` 聊天命令。
- 抓取公共网页、图片和可选视频字幕，并生成可编辑提示词草稿。

## Web Client 能力

Client 入口使用 DSH 的 `window.__ModuleLoader__` classic-script 格式，导出：

```js
exports.apply = apply
exports.inject = ['slots', 'layout']
exports.name = 'feishu-prompt-library'
```

Client 向 DSH 注册：

- `sidebar.panellist`：左侧栏入口。
- `main`：完整提示词库页面。

页面提供搜索、目录、排序、卡片编辑、复制、删除确认、快速收藏、设置和同步状态。设置与反馈入口固定在左侧栏底部，反馈会在新窗口打开项目 GitHub 新建 Issue 页面。
它还负责接收聊天命令产生的 pending draft，自动切换至主面板，并展示输入、分析、确认三个状态。

## 数据与隐私

- 提示词默认保存在本机。
- 只有用户安装并登录 `lark-cli`，且关联 Base 后，内容才会同步到飞书。
- 外部链接只允许 `http:` 和 `https:`。
- 删除操作需要二次确认。
- 本地 API 只接受同源请求。
- 提示词与手记的底部快速输入草稿分别保存在当前 Web 客户端的 `localStorage`，切换插件、应用或刷新后自动恢复；正式保存成功后清除，失败时保留，不写入 `store.json`，也不触发飞书同步。
- 网页抓取阻止 localhost、内网、链路本地地址和恶意重定向。
- 网页抓取会把 DNS 检查结果固定到实际连接地址，降低 DNS rebinding 风险。
- 导入草稿在确认前只保存在 Host 内存中。
- 自动同步只在插件页面可见、窗口聚焦且 `autoSync` 开启时运行；离开、失焦或隐藏后，待执行的自动同步会取消。
- 检测到已关联的飞书 Base 被删除时，Host 会新建替代 Base、更新本地远端配置，并把当前本地词库同步回去。
- 本地 `store.json` 每次写入前按时间备份，最多保留 3 份；文件损坏时优先恢复最新有效备份。
- 备份目录可在设置中修改为任意可写绝对路径，已有最多 3 份备份会迁移到新目录；也可以点击「打开目录」，用系统文件管理器直接查看实际生效的目录。
- 同步按 200 条一批执行；远端仍有其他记录时，单条远端删除会同步到本地。
- 每次同步都会在本地记录触发原因、时间、是否有变化和各类条数（失败时记录错误），最多保留最近 100 条，累计次数单独计数；记录只存在本机 `store.json`，不上传。

## 兼容性

- DSH `>= 0.3.0-rc.1`
- Node.js `^22.19.0 || >=24.0.0`
- macOS、Windows、Linux；备份目录可分别在访达、资源管理器和 Linux 默认文件管理器中打开
- 可选的 `@larksuite/cli`
