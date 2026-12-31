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
- **Prompts + Usage Notes** — switch cleanly between Prompts and Usage Notes (`使用手记`) with a unified multi-column card grid, independent folders, inline `#tag` extraction, pinning, `/save-note`, and one-click promote-to-prompt.
- **Shared DSH 0.4.0 Auxiliary AI Model** — one shared auxiliary model slot (`Feishu Prompt Library AI`) powers automatic title/category generation for both prompts and usage notes, `/save-note`, and `/organize-prompt`, with safe failure alerts instead of silent fallback.
- **Exact formatting** — line breaks, indentation, spaces and tabs are preserved.
- **Local first** — the library remains usable offline and does not require Feishu.
- **Cloud mirror** — changed prompts and usage notes sync automatically to Feishu/Lark Base with rolling disaster-recovery snapshots.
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

The local library works immediately. Feishu sync is optional and requires `lark-cli`. To pick a dedicated auxiliary model for AI title/category generation and smart import, configure **Feishu Prompt Library AI** in DSH's auxiliary model settings.

To upgrade an existing installation in DSH, remove the plugin first and reinstall `@latest` (removing the plugin never deletes local data under `~/.dsh/feishu-prompt-library/`).

## Manage prompts and usage notes locally

- Organize prompts and usage notes into independent folders, with a virtual "Uncategorized" group shown whenever uncategorized items exist.
- Leave title or folder blank on save to let the shared auxiliary AI model fill them in automatically; if AI fails (offline, quota exceeded, timeout), an alert dialog explains why and saves the item with unset title/category.
- Search titles, body text and tags.
- Copy directly to the clipboard.
- Edit without rewriting whitespace.
- Quick-save with `Cmd/Ctrl + Enter` from the enlarged bottom capture area.
- Automatically restore unfinished quick-capture drafts after switching panels or refreshing; clear them only after a successful save.
- Keep three rolling backups for normal saves, local overwrite snapshots (`overwrite-backup.*.json`), and remote overwrite snapshots (`remote-backup.*.json`), with one-click restore under Settings.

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

### Linking: merge or overwrite local

Linking an existing Base never writes immediately. The plugin first reads the remote side and shows a dialog with the local and remote record counts plus three choices:

| Choice | Behaviour |
|---|---|
| Merge | Current behaviour: remote records are pulled down and local records are pushed up. |
| Overwrite local with remote | Local only: after linking, the local library matches the remote one exactly. Nothing is written to the remote and its structure is left untouched. |
| Cancel | Nothing changes. |

Overwrite details:

- Before anything changes, the current `store.json` is copied to `overwrite-backup.<timestamp>.json` in the backup directory. This file is not subject to the "keep three backups" limit. If the backup fails, the overwrite is abandoned and local data stays as it is.
- Prompts that exist only locally are backed up and then removed; prompts that exist on both sides take the remote content.
- Overwrite never creates fields, tables or records, never renames or deletes remote tables, and does not trigger a sync. The next sync after an overwrite is a no-op.
- Folders are rebuilt from the remote tables: one folder per table, with uncategorized records living in the `未分类` table.

Overwrite is unavailable — the button is disabled with an explanation, and neither local data nor the remote configuration changes — when:

- The remote cannot be read (tables, fields or records).
- The remote is not a standard prompt library: missing standard fields, empty or duplicate table names, duplicate prompt IDs, records flagged as deleted, a record whose `分类` value does not match its table name, or uncategorized records outside the `未分类` table.

Merge and Cancel stay available in those cases.

Each local folder maps to a Feishu Base table.
Every sync leaves a local record — finish time, trigger (panel opened, prompt saved or deleted, category change, manual sync, link or create Base), whether anything changed with per-kind counts, and the error message on failure. The newest 100 records are kept and shown under Settings → Sync log; the overall sync count keeps growing past that limit. Records are matched by a stable prompt ID, and the newer `updatedAt` value wins. The plugin supports pagination, batching, deleted-table recovery and recovery from a removed Base.

The automatic sync switch in Settings → General preferences controls both directions, including reopening the panel, returning focus, saving, importing, deleting, pinning and category changes. Disabling it cancels pending automatic syncs while local saves, in-progress syncs and explicitly requested syncs remain available.

```bash
npm install -g @larksuite/cli
lark-cli auth login --recommend
```

## Requirements

- DSH `>= 0.4.0`
- Node.js `^22.19.0 || >=24.0.0`
- macOS, Linux or Windows
- `lark-cli` only when Feishu/Lark sync is enabled

## Privacy

The primary prompt and usage-note store is local. Unfinished quick-capture drafts stay in the current Web client's `localStorage` and never trigger cloud sync. The plugin contacts Feishu/Lark only when you configure and use cloud sync. Import links cannot access localhost or private-network addresses.

## Development

```bash
npm run build:client
npm test
npm run check
npm pack --dry-run
```

See the [Chinese README](README.md), [technical overview](docs/DETAIL.en.md) and [GitHub Issues](https://github.com/bytedd/dsh-feishu-prompt-library/issues).

## License

MIT
