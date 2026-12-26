# Contributing to dmt

See the [contributor roadmap](docs/contributor-roadmap.md) for tasks grouped by area, difficulty and acceptance check.

Use the [setup instructions](README.md#development). Work in a branch and send a pull request with the behavior change, test results and screenshots for UI changes. Use synthetic fixtures. Never attach private datasets, model weights, real offers or live mobile QR codes.

- `src/profile.js`: file fingerprinting, CSV scoring and the offer contract. Add tests for format changes; keep existing exported offers readable.
- `src/check.js`: the findings behind `dmt check`. A new finding needs one test that triggers it and one ordinary table that does not. Never put cell contents in a finding.
- `src/check-command.js`: arguments, printed and saved reports, and exit codes.
- `src/App.vue`, `src/Mobile.vue`: desktop library, verification and mobile session controls.
- `src-tauri/src/main.rs`: native dialogs and embedded Mullama. Keep inference opt-in.
- `src-tauri/src/mobile.rs`: network session, upload limits and approval. The phone cannot choose save paths or publish offers.
- `src-tauri/mobile.html`: reviewed snapshot of `index.html` from the separate dmt-mobile repository. Update both copies together.

Run `npm test`, `npm run build:web`, `npm run screenshots` and `cargo test --locked --manifest-path src-tauri/Cargo.toml`. Format with Prettier and `cargo fmt --manifest-path src-tauri/Cargo.toml`.

For a real model smoke test, set `DMT_TEST_GGUF` to the absolute path to a trusted local GGUF text model before running the Rust tests. Without it, the inference check skips generation. To include the phone browser test, append `-- --include-ignored` to the Rust test command. This opens a short-lived loopback listener and sends a synthetic image from Chrome.

## Release checklist

Keep the Cargo and npm versions in sync. Update the numeric WiX version in `src-tauri/tauri.conf.json` for each Windows installer. Run the **Desktop builds** workflow manually on the intended revision before tagging. Test a clean install, model loading, mobile approval, delivery verification and uninstall on each target. Verify any signing and notarization requirements before making the draft public.
