# Manual Publish & Browser-Assisted Publishing

This document defines the publishing workflow upgrade for PulseCraft. It extends the existing Content Repurposer, Scheduler, platform policy gates, and publish audit log; it does not replace them.

## Goals

1. Preserve the existing native drafts for all 10 supported platforms.
2. Make manual publishing a genuine creator workflow rather than immediately marking a queued post as Published.
3. Provide one-click copy and open-platform actions, then require creator confirmation before recording publication.
4. Offer Playwright as an optional, self-hosted browser-assistance adapter. Official platform APIs remain the preferred automated path.
5. Never claim a post was published unless an API response or explicit creator confirmation establishes that outcome.

## Manual Publish lifecycle

Use a distinct lifecycle field rather than overloading the existing queue status:

- `Queued`: scheduled and waiting.
- `Ready`: cleared by the existing decision, platform-auth, and rate-cap gates.
- `Awaiting Manual Publish`: the scheduled slot is due and the platform-specific draft is ready for the creator.
- `Published`: creator confirmed that they completed native posting, or a verified official connector returned success.
- `Failed` / `Skipped`: explicit terminal outcomes with a reason.

Recommended per-post fields:

- `publishMode: 'manual' | 'official_api' | 'browser_assisted'`
- `manualPublishState: 'not_ready' | 'awaiting_creator' | 'opened' | 'confirmed' | 'skipped'`
- `manualPublishNotifiedAt?: string`
- `manualPublishConfirmedAt?: string`
- `platformComposerUrl?: string`

### Creator flow

1. Scheduler marks a due, policy-cleared post as `Awaiting Manual Publish`.
2. Dashboard notification/in-app inbox displays platform, account, scheduled time, caption, hashtags, thread parts, and media requirements.
3. Creator selects **Copy caption**, **Copy hashtags**, **Copy full post**, or **Open platform**.
4. Creator publishes natively in the platform app/site.
5. Creator selects **I published this**. Only then does PulseCraft mark the item `Published` and append an audit log.
6. A separate **Skip** action records a skipped outcome without pretending it was published.

Clipboard access must be initiated by a user gesture. If clipboard permission is unavailable, show selectable text and a fallback copy instruction. Notifications are best-effort: use in-app notifications by default and optional browser notifications only after permission is granted.

## Browser-assisted mode (optional)

### Deployment boundary

Playwright browser automation is an opt-in feature for a trusted, self-hosted installation. It is disabled by default and should not be enabled on a public multi-user deployment without authentication, per-user isolation, and a secure profile-storage design.

Suggested environment variables:

- `PULSECRAFT_BROWSER_AUTOMATION_ENABLED=false`
- `PULSECRAFT_BROWSER_PROFILE_DIR=./.pulsecraft-browser-profile`
- `PULSECRAFT_BROWSER_HEADLESS=false`

The browser profile directory must be outside the public web root, excluded from Git, backed up only with explicit user consent, and readable only by the operating-system account running PulseCraft. Do not accept raw cookie strings or browser storage-state JSON through public API requests. The creator signs in interactively in their own local browser profile.

### Safe execution contract

- Playwright is an optional adapter; the app must work fully without it.
- Use platform-specific adapters with explicit capability declarations. Do not infer that a platform is supported merely because a composer page is reachable.
- Require a fresh per-post creator confirmation before any final submit action.
- Do not bypass CAPTCHA, MFA, rate limits, account restrictions, bot detection, or platform safety controls.
- Do not use stealth plugins, fingerprint spoofing, proxy rotation, or hidden session-cookie extraction.
- Enforce the existing per-platform daily caps, minimum spacing, approval mode, and audit log before browser actions.
- Use conservative pacing and stop on unexpected page structure, login prompts, security challenges, or ambiguous composer state.
- Never retry a submit automatically when the result is uncertain; surface `Needs Review` to prevent duplicate posts.
- Prefer official APIs whenever the platform offers an approved publishing API and the account has the required scopes.
- Browser-assisted publishing may be unavailable or disallowed under a platform's terms. Show this as an explicit capability state rather than promising universal posting.

### Adapter contract

Each platform adapter should expose:

- `capability(): { supported: boolean; reason: string }`
- `openComposer(page): Promise<void>`
- `fillDraft(page, post): Promise<void>`
- `verifyDraft(page, post): Promise<{ ready: boolean; reason?: string }>`
- `submitAfterConfirmation(page): Promise<{ submitted: boolean; reason?: string }>`

Adapters must use maintained, tested selectors and stop safely when selectors do not match. Initial implementation should ship with no platform marked browser-publish-ready until its adapter has integration tests against a dedicated test account and a human-reviewed platform-policy check.

## UI additions

Add a **Publishing Center** section to the Scheduler:

- Tabs: `Ready to Publish`, `Awaiting Confirmation`, `Published`, `Needs Review`.
- Each draft card: platform, account handle, due time, content preview, media requirements, and policy/readiness status.
- Actions: `Copy Caption`, `Copy Hashtags`, `Copy Full Post`, `Open Platform`, `I Published This`, `Skip`.
- Browser-assisted controls appear only when the feature flag is enabled and the selected platform adapter reports a tested capability.
- Publish history records mode, actor/confirmation source, timestamp, platform, post ID, and outcome.

## Available API endpoints

- `GET /api/scheduler/manual-drafts`: list manual drafts. Defaults to active drafts awaiting creator action. Optional filters: `state=active|published|skipped|all`, `limit=1..250`.
- `POST /api/scheduler/manual-drafts/:id/opened`: record that the creator opened the native platform.
- `POST /api/scheduler/manual-drafts/:id/confirm`: record explicit creator-confirmed native publication.
- `POST /api/scheduler/manual-drafts/:id/skip`: record a skipped draft.
- Legacy `POST /api/scheduler/manual`: body `{ postId, action: 'opened' | 'confirm' | 'skip' }`; it delegates to the same transition service.
- `POST /api/scheduler/notifications`: idempotently promotes due posts using the same tested workspace-timezone/quota policy as the background worker.
- `GET /api/scheduler/browser`, `POST /api/scheduler/browser`, `DELETE /api/scheduler/browser`: inspect browser availability, open a platform landing page in the local persistent profile, or close that session.

All mutating endpoints require the admin bearer token and a same-origin Origin header. Manual actions validate the server-owned queue record, use the per-post lock, reject repeat terminal actions, and persist the queue transition with its audit row atomically. Only `confirm` marks a post Published; `skip` is recorded as a distinct Skipped outcome.

The following remain future adapter contracts and are **not implemented**: `/api/scheduler/browser/prepare` and `/api/scheduler/browser/submit`. The current Playwright helper opens a platform landing page only; it does not fill or submit posts.

## Implementation sequence

1. Add the manual-publish lifecycle and persistence without changing existing queue compatibility.
2. Add Publishing Center UI, clipboard actions, platform composer links, notifications, and explicit creator confirmation.
3. Add tests for daily caps, approval holds, duplicate confirmation, skipped posts, and restart persistence.
4. Add the Playwright feature flag, local-only profile bootstrap, adapter interface, and browser health checks.
5. Add one platform adapter at a time only after policy review and integration tests.
6. Update README, API reference, and self-hosting instructions. Run lint, typecheck, build, and the full test suite.

## Acceptance criteria

- Manual mode never silently marks a post as Published.
- A draft is not marked Published until the creator confirms or a verified official API reports success.
- Copy/open actions work without social API credentials.
- Manual mode remains usable when Playwright is not installed.
- Browser automation is disabled by default and unavailable on unsupported platforms.
- No cookies, tokens, passwords, or MFA codes are exposed to the browser client or written to logs.
- Uncertain browser submit outcomes are held for human review, never blindly retried.


## Implemented in the current feature branch

The first implementation now includes:

- Manual queue dispatch moves eligible posts into `awaiting_creator`; it no longer marks them Published automatically.
- `POST /api/scheduler/manual` records `opened`, `confirm`, and `skip` actions. A post becomes Published only after explicit creator confirmation.
- The Scheduler checks `POST /api/scheduler/notifications` on a 60-second interval while the screen is open. It uses the same due-selection policy as the opt-in background worker, so workspace timezone and daily quota rules are consistent. It updates the Publishing Center and can send desktop notifications after browser permission is granted.
- `lib/scheduler-time.ts` interprets datetime-local values in the configured workspace timezone.
- Queue, publish logs, workspace project config, and validated platform publishing policy are stored atomically in a local JSON file. Set `PULSECRAFT_DATA_FILE` to choose another path. OAuth and webhook credentials are intentionally excluded from this persistence file and remain process-memory-only.
- The Playwright-assisted browser launcher is disabled by default. Set `PULSECRAFT_BROWSER_AUTOMATION_ENABLED=true`, install Chromium with `npx playwright install chromium`, and run PulseCraft on the same desktop account that owns the browser profile. The launcher opens a platform page in a persistent local profile; it does not fill or submit posts. The creator signs in and publishes manually.

### Actual implemented endpoints

- `POST /api/scheduler/notifications`: promote due posts into the manual publishing center and return updated queue state. Requires a same-origin request; it is intentionally not a mutating GET.
- `GET /api/scheduler/manual-drafts`: creator inbox for active, published, skipped, or all draft records.
- `POST /api/scheduler/manual-drafts/:id/:action`: resource action route for `opened`, `confirm`, and `skip`.
- `POST /api/scheduler/manual`: legacy body action `{ postId, action: 'opened' | 'confirm' | 'skip' }`.
- `GET /api/scheduler/browser`: feature-flag and Playwright availability status.
- `POST /api/scheduler/browser`: body `{ platform }`; open the platform page in the local persistent browser.
- `DELETE /api/scheduler/browser`: close the local persistent browser session.

### Operational limitations

In-app polling runs only while the Scheduler screen is open. An opt-in process-local worker can also check due reminders every 30 seconds on exactly one long-running self-hosted instance. Browser assistance requires a graphical self-hosted machine and does not support headless/cloud environments. Persistent JSON storage is intended for a single local instance; do not run multiple replicas against the same file. OAuth and webhook connection sessions are not yet durable across restarts. Protect the data directory with OS-level access controls and include it in backups only if desired.


## Server-owned platform policy hardening

The publishing and due-reminder endpoints now read the queue and platform policy from the server store. Effective platform connection status is derived from server-held OAuth sessions and direct connector sessions rather than accepted from browser settings. Publish requests may select a post ID and mode, but cannot replace the queue or submit client-defined authorization records. Platform policy edits are validated and persisted through PUT /api/auth/platforms. The policy sanitizer rejects client-asserted connected states, strips webhook URLs and connector modes, and clamps daily/hourly caps. Queue mutations and publishing requests require same-origin requests. A Local Bridge label alone is not treated as proof that a post was published; a verified server-side publisher must return success.


## Background due-reminder worker

The custom self-hosted Node.js runtime (`server.ts`) supports a server-side reminder worker when `PULSECRAFT_SCHEDULER_WORKER_ENABLED=true` is explicitly configured on exactly one instance. Once enabled it checks every 30 seconds and:

- processes only posts already marked `Ready`;
- respects scheduler and due-reminder switches, platform revocation/read-only policy, and configured daily caps;
- marks eligible posts `awaiting_creator`, persists the queue, and writes an audit entry;
- never submits a post to a social platform or marks it Published automatically.

The worker is process-local and requires the long-running `server.ts` process. Leave the flag false on additional replicas. It is not a durable distributed job queue and does not run in serverless deployments or while the host is stopped. The Scheduler UI continues to poll for state changes and display desktop notifications when open and permission is granted. For multi-instance hosting, use a shared database plus a durable queue and a leader-lock implementation before enabling the worker on more than one replica.


### Custom webhook destination security and receipt contract

Public webhook URLs must use HTTPS on port 443 and resolve only to public IP addresses. PulseCraft rejects localhost, private, loopback, link-local, carrier-NAT, multicast, reserved, and documentation addresses. DNS is revalidated at dispatch and the HTTP request is pinned to the resolved address; redirects are not followed. Requests time out after 10 seconds and are limited to 1 MiB.

A generic HTTP 2xx means only that the webhook accepted a request. To mark a post as Published, the receiver must return an `application/json` response with `{"published":true,"platformPostId":"..."}`. If this receipt is absent or the network result is uncertain, PulseCraft moves the post to creator confirmation and will not blindly retry it. This prevents an accepted-but-unconfirmed webhook from being reported as published or duplicated.

For a trusted local/LAN receiver such as a self-hosted n8n instance, explicitly set `PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK=true` in the server environment. This permits private addresses, HTTP, and non-standard ports; only enable it when the webhook destination is under your control.


### Duplicate-dispatch protection

The self-hosted server takes a per-post in-flight lock before dispatching a batch. A second request for the same post receives HTTP 409 while the first request is in progress. Manual confirm/skip actions share the same lock. After a webhook or official API network timeout, or another uncertain response, the post is moved to creator confirmation and excluded from further automatic/live dispatch until the creator resolves it. Queue state patches are merged into the latest server queue before the state file and audit entries are persisted, so an async platform request does not overwrite unrelated queue edits. The lock is process-local, matching the single-instance JSON-store deployment model.


Webhook result handling is intentionally conservative: HTTP 3xx/4xx responses are recorded as rejected/failed and remain retryable without consuming daily quota. HTTP 5xx responses and 2xx responses without the explicit publication receipt remain in creator verification and are excluded from automatic retry because the receiver may have completed the external side effect. Requests have a 10-second absolute wall-clock deadline and a 64 KiB response limit; exceeding either aborts the request/socket.
