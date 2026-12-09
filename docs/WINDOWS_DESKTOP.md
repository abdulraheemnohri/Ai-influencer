# PulseCraft Windows Desktop (local-first)

PulseCraft's desktop target wraps the existing Next.js + custom Node.js/WebSocket server in Electron. The server runs on the same computer and binds only to \`127.0.0.1\`; the desktop window connects to that local origin. No hosted PulseCraft account or central SaaS server is required.

## Requirements for building

- Windows 10 (22H2 recommended) or Windows 11, x64
- Node.js 24.12 or newer
- npm
- Internet access during dependency installation and the first build (the installer itself can be used offline after it is downloaded)

## Build the Windows installer

From PowerShell in the repository root:

\`\`\`powershell
npm install
npm run desktop:build
\`\`\`

The NSIS installer is written to \`release/desktop/\`. The desktop build runs the normal Next.js production build, bundles the custom server entry point, then packages the Electron shell. Docker is not used.

For a portable unpacked test build:

\`\`\`powershell
npm run desktop:dir
\`\`\`

## Local storage and privacy

The desktop host sets the runtime data paths under Electron's per-user \`app.getPath('userData')\` directory:

- \`data/scheduler-state.json\` — local scheduler and workspace state
- \`data/local-config.enc.json\` — encrypted local configuration
- \`data/local-config.enc.json.key\` — matching encryption key
- \`browser-profile/\` — optional local browser-assistance profile
- \`logs/server.log\` — local server output

The current credential vault uses AES-256-GCM and a separate local key file. This protects against accidental plaintext storage but is **not equivalent to Windows DPAPI or a hardware-backed credential store**: anyone who can read both files under the same OS account can decrypt the vault. Do not treat this implementation as a substitute for OS account security. Windows OS-backed key protection is a required follow-up before making strong at-rest security claims.

## Network behavior

- The embedded server binds to loopback only.
- A free local TCP port is selected at startup; the app probes the local health endpoint before opening the UI.
- External AI providers and social platforms are contacted over HTTPS only when the user configures and invokes those integrations.
- Internet access is required for cloud AI and social publishing. Local drafts and any downloaded local model can work without internet.
- The scheduler runs only while the desktop application/server process is running. Windows startup registration and tray/background lifecycle are not included in this first desktop shell.

## Platform automation boundary

Automated publishing is available only through implemented platform APIs and permissions granted by the account owner. Platforms without a verified API adapter remain creator-assisted. The desktop shell does not bypass platform restrictions or automate credentials through hidden browser scraping.

## Current limitations

This is the first Windows desktop packaging foundation, not a complete production installer release. SQLite migration, Windows OS-backed credential encryption, local model download/import/runtime management, task-level local/cloud AI routing, signed installer updates, and full OAuth connector lifecycle remain separate implementation milestones. The desktop installer should not be distributed as a production release until CI has built and tested the Windows artifact.
