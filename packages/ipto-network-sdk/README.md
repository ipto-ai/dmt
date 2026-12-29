# IPTO Network Rust client

DMT builds `network.rs` and `network_desktop.rs` directly. RL-studio, DMT CLI and IPTO CLI ship the same Rust modules as reviewed snapshots so each project can build from its own checkout. The desktop bridge returns only the user code and verification instructions. The CLI adapter writes the user code to stderr and renders JSON previews before confirmed writes. Network commands do not extend the MCP tools.

With `RL-studio`, `dmt-cli` and `ipto-cli` checked out beside DMT, run `node packages/ipto-network-sdk/sync.mjs` to check snapshots. Use `--write` to refresh them after reviewing changes. Run formatting, tests and builds in each repo. Rust modules support both 2021 and 2024 editions.

The shared command surface is `network login`, `me`, `profile`, `requests`, `request ID`, `listings`, `draft FILE`, `submit ID --updated-at TIMESTAMP`, `respond ID FILE`, `responses`, `drives`, `offers`, `orders` and `logout`. The three metadata writes require `--confirm`. See [CLI examples](https://github.com/ipto-ai/dmt-cli#ipto-network-source-builds).

Apps share an identity through the browser. Each app and environment has a separate device grant. The credential store is Windows Credential Manager, macOS Keychain or Linux Secret Service. No file fallback is provided. Use `IPTO_NETWORK_ENV=local` for a local Worker on port 8787, `test` or `next-test` for isolated deployments. Unset selects production. Changing a local AI runtime or legacy license API cannot redirect supplier credentials.
