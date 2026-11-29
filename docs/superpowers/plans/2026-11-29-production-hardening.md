# Production Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every production-review finding without losing existing prompt data or weakening the local-first Feishu sync workflow.

**Architecture:** Keep the current Host/Web Client split. Add bounded local-store backups, batched remote synchronization, explicit remote-delete semantics, per-client activity leases, fixed-size request handling, stricter HTTP origin checks, pinned public-network fetching, cross-platform CI, and release assets.

**Tech Stack:** Node 22 ESM Host, DSH commands/LLM/webServer services, browser-hosted React classic script, Node test runner, Playwright manual E2E scripts, GitHub Actions, npm publication.

**Spec:** This plan implements the production review of commit `d42bb72`.

## Global Constraints

- Keep the package ID, API prefix, and local data directory unchanged.
- Preserve prompt content exactly, including tabs, blank lines, and trailing whitespace.
- Keep automatic synchronization limited to an active, visible plugin surface and respect `autoSync`.
- Keep at most three timestamped store backups.
- Never save imported content before explicit confirmation.
- Only accept public HTTP(S) sources for server-side fetching.
- Keep macOS, Windows, and Linux in the declared support matrix.
- Do not claim real Feishu publish success unless the command succeeds.

---

### Task 1: Bounded Store Recovery

**Files:**
- Modify: `lib/index.js`
- Test: `test/store-recovery.test.js`

**Interfaces:**
- Produces: `BACKUP_LIMIT = 3`
- Produces: timestamped backups under `~/.dsh/feishu-prompt-library/backups/`
- Consumes: existing atomic `saveStore()` write chain

- [ ] **Step 1: Write a failing test that corrupts `store.json`, saves four revisions, and asserts three timestamped backups remain and the newest valid backup is restored.**
- [ ] **Step 2: Run `node --test test/store-recovery.test.js`; expect failure because backups do not exist.**
- [ ] **Step 3: Implement backup-before-write, newest-valid-backup restore, corrupt-file quarantine, and pruning to exactly three files.**
- [ ] **Step 4: Run the focused test, then `npm test`.**
- [ ] **Step 5: Commit the store recovery change.**

### Task 2: Batched Sync and Remote Deletion Semantics

**Files:**
- Modify: `lib/index.js`
- Test: `test/remote-batching.test.js`
- Modify: `test/remote-sync.test.js`
- Modify: `test/remote-recovery.test.js`
- Modify: `README.md`

**Interfaces:**
- Produces: `pushRemote(records) -> { ok, touched, created, deleted }`
- Produces: batches of at most 200 creates and updates
- Consumes: `remoteId` to distinguish never-synced local prompts from remotely deleted records

- [ ] **Step 1: Add a failing test with 201 local prompts and an empty remote table; assert both batches are issued and `created === 201`.**
- [ ] **Step 2: Add a failing test where remote has records but one previously-synced local prompt is absent; assert it is deleted locally rather than recreated.**
- [ ] **Step 3: Add a failing test where the remote table is completely empty; assert the explicit local-restore behavior remains.**
- [ ] **Step 4: Implement create/update batching, actual created counts, remote tombstones, and partial remote deletion handling.**
- [ ] **Step 5: Run focused tests and the full suite.**
- [ ] **Step 6: Commit the sync-consistency change.**

### Task 3: Image and Request Limits

**Files:**
- Modify: `lib/index.js`
- Modify: `lib/client.js`
- Modify: `lib/import-sources.js`
- Test: `test/request-limits.test.js`
- Test: `test/import-api.test.js`

**Interfaces:**
- Produces: `MAX_API_BODY_BYTES = 20 * 1024 * 1024`
- Produces: `MAX_IMAGE_BYTES = 10 * 1024 * 1024`
- Produces: HTTP 413 for oversized requests

- [ ] **Step 1: Add a failing test for a Base64 image whose JSON request is over 4 MiB but under 20 MiB.**
- [ ] **Step 2: Add a failing test asserting oversized HTTP request bodies return 413 rather than processing a truncated body.**
- [ ] **Step 3: Raise the Host request limit to accommodate a 10 MiB image after Base64 expansion and enforce it by byte count.**
- [ ] **Step 4: Align the client and server constants and add a clear 413 error message.**
- [ ] **Step 5: Run focused tests and the full suite.**
- [ ] **Step 6: Commit the request-limit change.**

### Task 4: Activity Leases, Visibility, and Auto-Sync Preference

**Files:**
- Modify: `lib/index.js`
- Modify: `lib/client.js`
- Modify: `test/activity-state.test.js`
- Modify: `test/activity-publisher.test.js`
- Modify: `test/activity-sync.test.js`

**Interfaces:**
- Produces: `setClientActivity(clientId, active, now)`
- Produces: `clientIsActive(now)` returns true while any client lease is live
- Produces: `/activity` response fields `{ ok, active, autoSync }`

- [ ] **Step 1: Add a failing multi-client lease test where one client leaves while another remains active.**
- [ ] **Step 2: Add a failing test proving `autoSync: false` prevents sync-on-entry.**
- [ ] **Step 3: Add a pure visibility helper test covering active panel + hidden document + unfocused window.**
- [ ] **Step 4: Implement per-client leases, TTL cleanup, focus/visibility listeners, and auto-sync preference checks.**
- [ ] **Step 5: Run focused tests and the full suite.**
- [ ] **Step 6: Commit the activity change.**

### Task 5: HTTP and Source-Fetch Hardening

**Files:**
- Modify: `lib/index.js`
- Modify: `lib/import-sources.js`
- Test: `test/api-origin.test.js`
- Test: `test/import-sources.test.js`

**Interfaces:**
- Produces: `requestIsSameOrigin(request)` that rejects missing origins for mutations
- Produces: pinned-address HTTP(S) fetching for non-injected production requests
- Produces: field-list failure propagation

- [ ] **Step 1: Add failing tests for a mutation with no Origin, a cross-origin mutation, and a same-origin mutation.**
- [ ] **Step 2: Add a failing test proving field-list failure is reported instead of treating all fields as missing.**
- [ ] **Step 3: Add a pinned-lookup source-fetch test that fails if the connection address differs from the checked address.**
- [ ] **Step 4: Implement mutation origin checks, byte-bounded request handling, pinned HTTP(S) connections, and field-list error propagation.**
- [ ] **Step 5: Run focused tests and the full suite.**
- [ ] **Step 6: Commit the security-hardening change.**

### Task 6: Honest Sync Responses and Accessible Dialogs

**Files:**
- Modify: `lib/client.js`
- Modify: `lib/index.js`
- Test: `test/sync-message.test.js`
- Test: `test/render-smoke.test.js`

**Interfaces:**
- Produces: remote link/create response `ok: false` when the follow-up sync fails
- Produces: shared focus-trap behavior for editor, import, settings, and confirmation dialogs

- [ ] **Step 1: Add failing tests for link/create responses whose follow-up sync fails.**
- [ ] **Step 2: Add render assertions for dialog focus containment and focus restoration hooks.**
- [ ] **Step 3: Return truthful sync failure responses while preserving linked remote state.**
- [ ] **Step 4: Implement focus trapping, Escape handling, initial focus, and focus restoration for all dialogs.**
- [ ] **Step 5: Run focused tests and the full suite.**
- [ ] **Step 6: Commit the response and accessibility change.**

### Task 7: Cross-Platform CI and Static Checks

**Files:**
- Modify: `.github/workflows/ci.yml`
- Create: `scripts/check-syntax.mjs`
- Modify: `package.json`
- Modify: POSIX-CLI tests to skip only on unsupported Windows shell execution

**Interfaces:**
- Produces: CI matrix for Ubuntu, macOS, and Windows on Node 22
- Produces: `npm run check` validates every JavaScript source file

- [ ] **Step 1: Add a failing syntax-script test using an intentionally invalid temporary file.**
- [ ] **Step 2: Implement recursive JavaScript syntax checking and wire it to `npm run check`.**
- [ ] **Step 3: Update CI to a three-OS matrix and ensure platform-specific tests skip only the unavailable shell mechanism.**
- [ ] **Step 4: Run the complete suite locally and verify all package scripts.**
- [ ] **Step 5: Commit the CI change.**

### Task 8: Documentation, Release, and Marketplace Readiness

**Files:**
- Modify: `README.md`
- Modify: `docs/DETAIL.zh.md`
- Modify: `docs/DETAIL.en.md`
- Modify: `package.json`

**Interfaces:**
- Produces: documented local restore and remote single-delete semantics
- Produces: documented backup behavior and at-most-three retention
- Produces: npm/GitHub release evidence for dshmarket discovery

- [ ] **Step 1: Update all documentation to match the implemented behavior and remaining environmental limitations.**
- [ ] **Step 2: Bump the patch version and run the full release verification.**
- [ ] **Step 3: Commit and push the complete hardening change.**
- [ ] **Step 4: Publish the package to npm if authenticated.**
- [ ] **Step 5: Create the matching GitHub release and verify GitHub Actions.**
