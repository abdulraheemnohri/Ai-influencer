# GitHub Packages Release (npm)

PulseCraft is distributed as a **Node.js application package** through GitHub Packages' npm registry. Docker and OCI images are not built or published.

**Package:** `@abdulraheemnohri/pulsecraft`  
**Registry:** `https://npm.pkg.github.com`

## Release workflow

1. Merge the reviewed, CI-verified branch to `main`.
2. Ensure `package.json` and `package-lock.json` contain the intended version.
3. Create and push a matching version tag. The tag must match `package.json` version without the leading `v`:

   ```bash
   git checkout main
   git pull --ff-only
   # Update package.json version and synchronize package-lock.json first.
   git tag -a v0.2.0 -m "PulseCraft v0.2.0"
   git push origin v0.2.0
   ```

4. GitHub Actions runs dependency installation, tests, TypeScript validation, and the production build.
5. If all checks pass, it publishes the npm package to GitHub Packages and creates a GitHub Release containing a source archive and generated release notes.

The release workflow uses repository-scoped `GITHUB_TOKEN` with `packages: write`; no personal access token is required by CI. The package's visibility and access are managed from GitHub Packages settings. A package may initially be private.

## Install from GitHub Packages

Configure npm to use GitHub's registry for the owner scope:

```ini
@abdulraheemnohri:registry=https://npm.pkg.github.com
```

Authenticate with a GitHub token that has package read access (classic PAT may require `read:packages`):

```bash
npm login --scope=@abdulraheemnohri --registry=https://npm.pkg.github.com
npm install @abdulraheemnohri/pulsecraft
```

This installs the published project source package. PulseCraft is a full self-hosted web application, not a small reusable library; install its package contents in a project workspace, install its dependencies, configure `.env.local` from `.env.example`, then run the documented Node.js build/start commands. The package is not a one-click hosted service and still requires a Node.js server.

## Download source release

Each version also has a GitHub Release with a source archive. It can be downloaded from the repository's Releases page without using npm or Docker.

## Security and configuration

Keep provider credentials and `PULSECRAFT_ADMIN_TOKEN` in a local environment file or deployment secret manager. Never add secrets to the package, source archive, Git history, or workflow logs. Configure persistent data storage and backups on the host where the application runs.

## Package format

- GitHub Packages type: npm
- Package: `@abdulraheemnohri/pulsecraft`
- Release tag: `vX.Y.Z`, matching `package.json`
- Published output: npm package plus GitHub Release source archive
- Container/OCI/Docker publishing: **disabled**
