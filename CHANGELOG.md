# dmt changelog

[Release plan](RELEASES.md) · [Published releases](https://github.com/ipto-ai/dmt/releases)

## Unreleased

## [v2.0.0-alpha.3](https://github.com/ipto-ai/dmt/releases/tag/v2.0.0-alpha.3) — 2026-12-29

- Added an optional **Network** workspace. Preview supplier listing metadata, find matched requests and review replies, drives, offers and orders. Connected features require the supplier API rollout and an approved account. Local files stay on the device.

- Added Storage with disk and workspace usage, JSON backup and restore, and confirmed cleanup of profiles and offers. Desktop builds migrate webview records into a local workspace file and reject stale writes.

- Settings detects common OpenCode, Claude and ChatGPT installations and offers MCP setup instructions and a copyable dataset review prompt.

- Added Settings for Clowd desktop and Mullama CLI, with setup links, model discovery and on-demand reviews of dataset statistics. Embedded GGUF review remains the default.

- Removed the desktop title bar. Drag or double-click the workspace or recovery header and use its buttons to minimize, maximize, restore or close the window.

- Reviewed desktop contributions improve CSV guidance, file labels, workspace recovery and removal confirmations. Added cross-app tests for Unicode submissions and long offers.

Contributors since alpha.2: [Dipankar Sarkar](https://github.com/dipankar), Abhishek Krishna and AndrewDisco. [Full changes](https://github.com/ipto-ai/dmt/compare/v2.0.0-alpha.2...v2.0.0-alpha.3).

## [v2.0.0-alpha.2](https://github.com/ipto-ai/dmt/releases/tag/v2.0.0-alpha.2) — 2026-12-26

- Set the minimum macOS deployment target to 12.0 for the desktop app and its embedded native dependencies. The first alpha used a target that lacked filesystem APIs needed by Mullama.
- Link the public desktop and mobile projects from the IPTO data network documentation.

## [v2.0.0-alpha.1](https://github.com/ipto-ai/dmt/releases/tag/v2.0.0-alpha.1) — 2026-12-26

First Tauri preview, powered by IPTO. This release is for testing with non-sensitive data.

### Added

- Import files up to 64 MiB and compare SHA-256 fingerprints locally.
- Inspect photo dimensions, recording duration, text counts and CSV structure where supported.
- Run an optional review of profile statistics through embedded Mullama with a local GGUF model.
- Receive files and messages from [dmt-mobile](https://github.com/ipto-ai/dmt-mobile) during a five-minute desktop session. Approve each save locally.
- Export unsigned JSON offers and verify a delivered file against the original offer.

### Migration

The Tauri workspace replaces the Electron client. Back up your files and old app data first. There is no automatic import of SQLite records, folder watches, accounts or models. Reimport files individually or in batches.

### Known limitations

LAN transfers use plaintext HTTP. Use Tailscale for encrypted transport. Offers do not authenticate sellers, settle payments or transfer rights automatically. Packages are unsigned. See [security guidance](SECURITY.md).
