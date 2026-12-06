# Feishu Prompt Library

[简体中文](README.md) | **English** | [npm](https://www.npmjs.com/package/dsh-feishu-prompt-library) | [Feedback](https://github.com/bytedd/dsh-feishu-prompt-library/issues)

[![npm version](https://img.shields.io/npm/v/dsh-feishu-prompt-library.svg)](https://www.npmjs.com/package/dsh-feishu-prompt-library)
[![CI](https://github.com/bytedd/dsh-feishu-prompt-library/actions/workflows/ci.yml/badge.svg)](https://github.com/bytedd/dsh-feishu-prompt-library/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/bytedd/dsh-feishu-prompt-library.svg)](LICENSE)

A local-first prompt library for DeepSeek Harness (DSH). Search, copy and edit prompts without leaving your AI workspace, then sync changes to Feishu Base, also known internationally as Lark Base.

![Feishu Prompt Library](docs/images/feishu-prompt-library-preview.png)

## Why this plugin

Prompt collections usually fail at the point of use: the prompt is stored somewhere else, copying it breaks formatting, and the good version is only available on one computer.

This plugin keeps the working copy inside DSH:

- **Fast access** — search the local library and copy a prompt without switching apps.
- **Exact formatting** — line breaks, indentation, spaces and tabs are preserved.
- **Local first** — the library remains usable offline and does not require Feishu.
- **Cloud mirror** — changed prompts sync automatically to Feishu/Lark Base.
- **Smart import** — turn an article, video or image link into an editable prompt draft.

## Quick start

### 1. Install

macOS:

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop \
  add dsh-feishu-prompt-library
```

Linux and Windows:

```bash
dsh plugin --profile desktop add dsh-feishu-prompt-library
```

### 2. Restart DSH

Quit DSH completely and reopen it. The **Feishu Prompt Library** entry will appear in the sidebar.

The local library works immediately. Feishu sync is optional and requires `lark-cli`.

## Manage prompts locally

- Organize prompts into folders.
- Search titles, body text and tags.
- Copy directly to the clipboard.
- Edit without rewriting whitespace.
- Quick-save with `Cmd/Ctrl + Enter`.
- Keep three timestamped backups and recover from a damaged main store.

Local data is stored at:

```text
~/.dsh/feishu-prompt-library/store.json
```

## Import from a link

Use `/organize-prompt` with text, an article link, an image link or a video page:

```text
/organize-prompt https://example.com/article
```

The plugin creates an editable title, category, tags and prompt body. Nothing is saved until you confirm the draft. Public video subtitles require the optional `yt-dlp` dependency.

Use `/save-prompt` when you already have a complete prompt and want it stored exactly as written:

```text
/save-prompt
Title: Code change risk review
Category: Engineering
Tags: review, tests
---
You are a senior code reviewer...
```

## Sync to Feishu Base

1. Install and authenticate `@larksuite/cli`.
2. Open the plugin settings.
3. Link an existing Base URL or create a new sync Base.

Each local folder maps to a Feishu Base table.
Every sync leaves a local record — finish time, trigger (panel opened, prompt saved or deleted, category change, manual sync, link or create Base), whether anything changed with per-kind counts, and the error message on failure. The newest 100 records are kept and shown under Settings → Sync log; the overall sync count keeps growing past that limit. Records are matched by a stable prompt ID, and the newer `updatedAt` value wins. The plugin supports pagination, batching, deleted-table recovery and recovery from a removed Base.

```bash
npm install -g @larksuite/cli
lark-cli auth login --recommend
```

## Requirements

- DSH `>= 0.2.2-rc.1`
- Node.js `^22.19.0 || >=24.0.0`
- macOS, Linux or Windows
- `lark-cli` only when Feishu/Lark sync is enabled

## Privacy

The primary prompt store is local. The plugin contacts Feishu/Lark only when you configure and use cloud sync. Import links cannot access localhost or private-network addresses.

## Development

```bash
npm test
npm run check
npm pack --dry-run
```

See the [Chinese README](README.md), [technical overview](docs/DETAIL.en.md) and [GitHub Issues](https://github.com/bytedd/dsh-feishu-prompt-library/issues).

## License

MIT
