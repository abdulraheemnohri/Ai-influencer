# Changelog

## 0.2.0 — Server Control & GHCR release

- Add responsive Server Control Center for runtime diagnostics and server-backed scheduler controls.
- Add token-protected local/remote server control API using `PULSECRAFT_ADMIN_TOKEN`.
- Persist server control settings, platform policies, queue, and audit-log retention.
- Derive platform connection status from server-held OAuth and direct connector sessions.
- Enforce scheduler, due-reminder, browser-assistance, queue-size, and log-retention controls.
- Add production Docker image and multi-architecture GitHub Container Registry publishing workflow.
- Add GHCR Compose deployment, release documentation, and server-control tests.
- Keep browser-assisted publishing creator-operated; final submission is not automated.

### Operational notes

- Server Control Center requires `PULSECRAFT_ADMIN_TOKEN` for local and remote access.
- JSON persistence is for one self-hosted server instance; it is not a multi-replica database.
- OAuth and direct-connector sessions remain process-memory-only and must be reconnected after restart.
- Due reminders still depend on the Scheduler screen polling; no background worker is included.
