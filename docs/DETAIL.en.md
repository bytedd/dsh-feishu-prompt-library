# Feishu Cloud Library DSH Plugin

## Purpose

`dsh-feishu-prompt-library` is a DSH bundle that ships both a Host plugin and a Web Client plugin.

It contributes:

- A Feishu Cloud Library entry in the DSH sidebar.
- A full prompt-library page.
- Local prompt storage, folders, tags, editing, and deletion.
- Optional two-way Feishu Base sync through the local `lark-cli`.
- Exact prompt import through `/save-prompt`.
- Source analysis and draft generation through `/organize-prompt`.

## DSH declarations

| Declaration | Location | Purpose |
|---|---|---|
| DSH Bundle | `package.json` → `dsh.bundle` | Makes the package a composable DSH profile bundle |
| Manifest version | `package.json` → `dsh.manifestVersion` | Declares DSH manifest format version 1 |
| Host entry | `main` / `exports["."]` | Loads `lib/index.js` |
| Web Client entry | `exports["./client"]` + `dsh.client` | Loads `lib/client.js` in the DSH Web client |
| Bundle patch | `cordis.patch.yml` | Registers the `feishu-prompt-library` Host row |
| Platforms | `dsh.bundle.platforms` | macOS, Linux, and Windows |
| Market metadata | `locale/zh.json`, `locale/en.json` | Provides marketplace title, summary, and detail files |

## Host plugin

The Host exports:

```js
export const name = 'feishu-prompt-library'
export const inject = ['webServer']
export function apply(ctx, config)
```

It owns the local store, serves the same-origin JSON API, detects `lark-cli`, manages Feishu Base records, registers import commands, resolves public sources, and produces reviewed prompt drafts.

## Web Client plugin

The Client registers the sidebar entry and main page through DSH slots. It provides search, folder navigation, prompt cards, editing, copying, confirmed deletion, quick capture, import review, sync settings, and responsive desktop UI. Prompt and usage-note quick-capture drafts are stored separately in the current Web client's `localStorage`, restored after panel switches or refreshes, and cleared only after a successful save; they never enter `store.json` or trigger Feishu sync. Settings and feedback remain in the sidebar footer; feedback opens the repository's GitHub new-issue page in a new window.

Automatic Feishu sync runs only while the Feishu Cloud Library panel is visible, the window is focused, and `autoSync` is enabled. Leaving, hiding, or unfocusing the panel clears its activity lease and cancels any delayed automatic sync.

Each sync leaves a local record with its trigger, time, whether anything changed and the per-kind counts (plus the error when it failed). The newest 100 records are kept while the total count keeps growing, and the records stay in the local `store.json` instead of being uploaded.

If the linked Feishu Base has been deleted, the Host creates a replacement Base, switches the saved remote target, and restores the local library into it.

The Host keeps three timestamped backup files at most, restores the newest valid backup when `store.json` is corrupt, and allows the backup directory to be changed to any writable absolute path. Existing backups are migrated to the new directory. The settings panel can open the effective backup directory in the platform file manager.

## Compatibility

- DSH `>= 0.3.0-rc.1`
- Node.js `^22.19.0 || >=24.0.0`
- macOS, Windows, and Linux, including opening backup directories in Finder, Explorer, and the Linux default file manager
- Optional `@larksuite/cli`
