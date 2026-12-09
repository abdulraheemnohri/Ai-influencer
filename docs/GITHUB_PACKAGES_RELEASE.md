# GitHub Packages Release (GHCR)

PulseCraft is distributed as a multi-architecture OCI container image through GitHub Packages / GitHub Container Registry (GHCR).

**Image:** `ghcr.io/abdulraheemnohri/pulsecraft`

## Release process

1. Merge a verified feature branch into `main` through the repository's normal review process. The main-branch push automatically publishes `latest` and a commit-SHA image after tests/build pass.
2. Confirm the GHCR workflow completes successfully.
3. For a named semantic release, create and push a version tag, for example:

   ```bash
   git checkout main
   git pull --ff-only
   git tag -a v0.2.0 -m "PulseCraft v0.2.0"
   git push origin v0.2.0
   ```

4. The `Publish PulseCraft to GitHub Container Registry` workflow runs tests, TypeScript, production build, and builds `linux/amd64` + `linux/arm64` images.
5. Main pushes publish `latest` and a SHA tag; version tags publish the semantic version, `latest`, and a SHA tag. Manual workflow dispatches publish a SHA-tagged build. All images include provenance and SBOM attestations.

The workflow uses the repository-scoped `GITHUB_TOKEN` and `packages: write`; no personal access token is required for the release workflow. The first published package may default to private visibility. Review package visibility in GitHub Packages before sharing it publicly.

## Pull and run

For a public package:

```bash
docker pull ghcr.io/abdulraheemnohri/pulsecraft:latest
docker compose -f docker-compose.ghcr.yml up -d
```

For a private package, first authenticate with an account that has package read access:

```bash
docker login ghcr.io
docker pull ghcr.io/abdulraheemnohri/pulsecraft:v0.2.0
docker compose -f docker-compose.ghcr.yml up -d
```

Set up `.env.local` from `.env.example` before starting Compose. For remote Server Control Center access, set `PULSECRAFT_ADMIN_TOKEN` to a unique high-entropy value (for example, generate one with `openssl rand -hex 32`) and enter it in the UI's access-token field. The token is required for both local and remote access, checked server-side with constant-time comparison, and the UI does not persist it. Keep all provider credentials in that local environment file or your deployment secret manager. Never add secrets to the image, Git history, release assets, or workflow logs.

## Persistent data

The supplied Compose file mounts the named volume `pulsecraft-data` at `/app/data` and sets:

```env
PULSECRAFT_DATA_FILE=/app/data/scheduler-state.json
```

Back up this volume before upgrades. OAuth tokens, webhook credentials, and browser session profiles are intentionally not included in the JSON settings backup; reconnect them after restore as needed.

## Server Control Center access

Set `PULSECRAFT_ADMIN_TOKEN` in `.env.local` before starting the container. Generate a unique token with `openssl rand -hex 32`. Enter that value in the Server Control Center UI; the browser keeps it in memory only. The API requires this token for both localhost and remote access, preventing spoofed `Host` headers from bypassing the access gate.

## Registry notes

- Registry: GitHub Container Registry (`ghcr.io`)
- Package name: `pulsecraft`
- Architectures: `linux/amd64`, `linux/arm64`
- Version tags: `vX.Y.Z` and `latest`
- Release trigger: pushed Git tag matching `v*`
- Package access and visibility are controlled from the repository owner's GitHub Packages settings.

This project is a self-hosted application image, not a reusable npm library. The Docker/OCI package is therefore the correct GitHub Packages format.
