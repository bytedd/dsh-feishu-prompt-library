# Smart Prompt Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let DSH users save a complete prompt as-is or turn text, webpages, images, and video links into a reviewed prompt draft before saving.

**Architecture:** The Host owns command registration, pending drafts, source resolution, and LLM calls. The Web Client polls for pending drafts, opens the main panel, claims the source, and presents an editable confirmation panel. Saving still uses the existing `/prompt` endpoint.

**Tech Stack:** Node 22 ESM Host, DSH command registration, native fetch, existing LLM service, classic-script React Client, Node built-in tests, Playwright live DSH test.

**Spec:** `docs/superpowers/specs/2026-11-29-smart-prompt-import-design.md`

## Global Constraints

- Never save before explicit user confirmation.
- Preserve exact prompt content in `/存提示词` mode.
- Only `http:` and `https:` URLs may be fetched.
- Reject localhost, private, link-local, and redirected private addresses.
- Limit remote responses to 4 MiB and analysis text to 40,000 characters.
- Do not auto-install `yt-dlp`.
- Existing manual add/edit/copy/delete and Feishu sync must keep working.
- Keep package ID, API prefix, and data directory unchanged.

---

### Task 1: Pending Draft Store and Command Triggers

**Files:**
- Create: `lib/import-drafts.js`
- Modify: `lib/index.js`
- Test: `test/import-drafts.test.js`

**Interfaces:**
- Produces: `createDraft(source, mode) -> { id, source, mode, createdAt }`
- Produces: `latestDraft() -> Draft | null`
- Produces: `getDraft(id) -> Draft | null`
- Produces: `claimDraft(id) -> Draft | null`
- Produces: host routes `GET /import/pending`, `POST /import/pending/:id/claim`
- Produces commands `存提示词` and `整理提示词`

- [ ] Write failing tests for one-time claim, expiry, and exact prompt parsing.
- [ ] Run the test and confirm failure.
- [ ] Implement the in-memory draft store and command parsing.
- [ ] Inject DSH `commands` and register both commands.
- [ ] Run tests and commit.

### Task 2: Safe Source Resolution

**Files:**
- Create: `lib/import-sources.js`
- Modify: `lib/index.js`
- Test: `test/import-sources.test.js`

**Interfaces:**
- Produces: `classifySource(input) -> 'text' | 'url'`
- Produces: `isPublicHttpUrl(url) -> Promise<boolean>`
- Produces: `resolveSource({ kind, value, image? }) -> { kind, title, text, image, warnings }`

- [ ] Write failing tests for text, HTML text extraction, image detection, private URL rejection, redirect rejection, and response-size limits.
- [ ] Run tests and confirm failures.
- [ ] Implement DNS/private-address checks and manual redirect handling.
- [ ] Implement text extraction and image base64 normalization.
- [ ] Implement optional `yt-dlp` metadata/subtitle lookup with graceful fallback.
- [ ] Run tests and commit.

### Task 3: Structured Prompt Draft Generation

**Files:**
- Modify: `lib/index.js`
- Test: `test/import-analysis.test.js`

**Interfaces:**
- Consumes: resolved source from Task 2.
- Produces: `generateImportDraft(source, instruction) -> { title, categoryId, tags, content, warnings }`
- Produces route `POST /import/analyze`.

**Constraints:**
- Return strict JSON fields.
- Retry once after invalid JSON.
- Category must exist or be empty.
- Image source uses a base64 image content block.
- No prompt is written to the store by analysis.

- [ ] Write failing tests with a fake LLM returning valid, fenced, invalid, and image-block responses.
- [ ] Run tests and confirm failures.
- [ ] Implement strict JSON extraction and validation.
- [ ] Implement text and image LLM messages.
- [ ] Return warnings without saving.
- [ ] Run tests and commit.

### Task 4: Client Pending Bridge and Import UI

**Files:**
- Modify: `lib/client.js`
- Modify: `test/render-smoke.test.js`

**Interfaces:**
- Client injects `slots` and `layout`.
- Background poll opens `PANEL_ID` when a pending draft exists.
- App claims the draft and opens a four-step import panel.
- Save action calls the existing `/prompt` endpoint once.

- [ ] Add a render test for supported source labels and confirmation action.
- [ ] Run the test and confirm failure.
- [ ] Implement pending polling and `ctx.layout.selectPanel`.
- [ ] Implement input, analysis, edit, retry, cancel, and confirm states.
- [ ] Support text, URL, image URL, clipboard image, and dropped image.
- [ ] Run tests and commit.

### Task 5: Documentation and Release Validation

**Files:**
- Modify: `README.md`
- Modify: `docs/DETAIL.zh.md`
- Modify: `docs/DETAIL.en.md`
- Modify: `test/e2e-live.mjs`

**Steps:**

- [ ] Replace “under development” command copy with implemented usage.
- [ ] Add exact `/存提示词` metadata format and fuzzy source examples.
- [ ] Run all unit tests, syntax checks, package contract, and pack dry-run.
- [ ] Build a temporary DSH Web profile and run the live import flow.
- [ ] Verify cancel does not write, confirmation does write, and Feishu sync still works.
- [ ] Commit and push.
