# 飞书云词库首发文案

## V2EX 标题

给 DSH 做了个提示词库：复制即用，还能从网页和视频自动整理并同步飞书

## 正文

最近在 DeepSeek Harness 里用提示词时，最烦的不是 Prompt 不够多，而是用的时候找不到。

提示词经常散在飞书、文章收藏、聊天记录和视频里。真正要用的那一刻，得切出去找，复制回来以后缩进和换行还容易坏。所以我把提示词库直接做进了 DSH：

- `⌘ K` / `Ctrl K` 搜索，点一下复制回模型；
- 换行、Tab、空行和缩进原样保留；
- 粘贴网页、视频或图片链接，可以整理成可编辑的提示词草稿；
- 本地优先，不配置飞书也能完整使用；
- 需要跨设备时，改动会自动镜像到飞书/Lark 多维表格。

支持 macOS、Windows 和 Linux，MIT 开源。

安装：

```bash
dsh plugin --profile desktop add dsh-plugin-feishu-prompt-library
```

GitHub：https://github.com/bytedd/dsh-plugin-feishu-prompt-library

刚发布，正在找第一批真实使用场景。如果你也在 DSH 里高频使用提示词，想请你看一下哪一步最别扭，尤其是搜索、链接整理和飞书同步这三块。

## 即刻 / X 短版

我把提示词库塞进了 DSH：`⌘ K` 搜索，点一下复制回模型，格式不变；改动后台同步到飞书 Base。

网页、视频和图片链接也能整理成可编辑的提示词草稿。本地优先，离线可用。

刚发布，想找 20 个真实使用 DSH + 提示词的人试试：
https://github.com/bytedd/dsh-plugin-feishu-prompt-library

## 英文短版

I built a local-first prompt library inside DeepSeek Harness.

Search with `Cmd/Ctrl + K`, copy straight back into the model without breaking formatting, and optionally mirror changes to Feishu or Lark Base. It can also turn article, video and image links into editable prompt drafts.

Looking for the first 20 people using DSH and prompts to try it:
https://github.com/bytedd/dsh-plugin-feishu-prompt-library
