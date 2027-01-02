<div align="center">
  <img src="mark.svg" width="88" alt="">
  <h1>dmt</h1>
  <p><strong>Collect data from your devices, check its quality and decide what to license.</strong></p>
  <p>Created by <strong>IPTO</strong> · <a href="LICENSE">MIT licensed</a></p>
  <p><strong><a href="https://ipto-ai.github.io/dmt-mobile/">Try it in your browser</a></strong>: check a CSV on your own device, with no account or install.</p>
  <p>
    <a href="#first-run">First run</a> ·
    <a href="#storage-and-migration">Storage and backups</a> ·
    <a href="#dmt-mobile">Phone companion</a> ·
    <a href="#direct-sales">Direct sales</a> ·
    <a href="#development">Development</a> ·
    <a href="CHANGELOG.md">Changelog</a> ·
    <a href="https://github.com/ipto-ai/dmt/releases">Releases</a> ·
    <a href="CONTRIBUTING.md">Contribute</a>
  </p>
  <p><code>Alpha</code> &nbsp; <code>Tauri 2</code> &nbsp; <code>Rust + Vue</code> &nbsp; <code>Embedded Mullama</code> &nbsp; <a href="LICENSE">MIT</a></p>
</div>

[Release plan](RELEASES.md) · Related resources: [AI Data Provenance](https://github.com/ipto-ai/awesome-ai-data-provenance#readme)

[Shared IPTO roadmap](https://github.com/ipto-ai/.github/blob/main/ROADMAP.md#one-delivery-across-11-projects) · [Help review the terms before approving a paired delivery](https://github.com/ipto-ai/dmt/issues/80)

![dmt library showing completeness, duplicate rows and uneven records for a coastal temperature dataset](docs/images/library.png)

IPTO is building a data supply network where contributors can set terms and AI labs can check a delivery. Use dmt to inspect files and prepare an offer before deciding what to share.

For example, a coastal research team can send field notes from a phone, check a table of readings for gaps and offer a research license for that table. A buyer can compare the delivered file with the fingerprint in the offer. The field notes stay on the team's devices.

**Your desktop is the primary device.** This alpha works locally without an account. Importing a file or saving an offer does not publish it to the network. Share an offer directly and arrange payment and delivery independently. For network publishing or metered access through an API or MCP, see the [IPTO documentation](https://docs.ipto.ai).

## First run

Download **2.0.0-alpha.3** for your desktop. These installers are unsigned. Check the [SHA-256 checksums](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/SHA256SUMS) and read the [workspace migration notes](https://github.com/ipto-ai/dmt/releases/tag/v2.0.0-alpha.3) before installing.

| Platform | Installer |
| --- | --- |
| Windows x64 | [EXE](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/windows-x64-dmt_2.0.0-alpha.3_x64-setup.exe) · [MSI](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/windows-x64-dmt_2.0.0-alpha.3_x64_en-US.msi) |
| macOS | [Apple Silicon](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/macos-arm64-dmt_2.0.0-alpha.3_aarch64.dmg) · [Intel](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/macos-x64-dmt_2.0.0-alpha.3_x64.dmg) |
| Linux x64 | [AppImage](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/linux-x64-dmt_2.0.0-alpha.3_amd64.AppImage) · [Debian package](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/linux-x64-dmt_2.0.0-alpha.3_amd64.deb) |

1. Open dmt or [build from source](#development), then choose **Import files**. Try the included [sample CSV](examples/observations.csv).
2. Select a file to inspect its size, available measurements and SHA-256 fingerprint. Byte-identical imports share one library entry.
3. For an optional second opinion, choose **Mullama review** and select a trusted local GGUF text model. dmt loads it in-process and asks for two checks based on the profile. The prompt excludes filenames, hashes and raw content. Generated advice can be wrong and never changes the score.
4. Review consent, ownership, location metadata and private information. Choose **Create offer** only for material you can license.

| Input | Local assessment |
| --- | --- |
| UTF-8 CSV | Missing cells, exact duplicate rows, inconsistent widths and a reproducible structural score |
| Photos and video | Dimensions where supported by the system webview; duration for playable video |
| Audio | Duration where supported |
| Text and messages | Line and character counts for `.txt` and `.md` files up to 8 MiB |
| Every accepted file | Byte size and SHA-256, including files whose media metadata cannot be read |

Files are limited to **64 MiB each**. Table scoring applies to comma-separated UTF-8 `.csv` files up to 8 MiB, 100,000 records, 256 columns and one million cells. Use at least two distinct, nonempty headers. Larger CSVs within the file limit receive a fingerprint only.

<details>
<summary>What does a CSV score mean?</summary>

The score is the rounded arithmetic mean of three percentages: filled cells within the header width, distinct parsed records, and rows matching the header width. Empty lines are skipped. Whitespace-only cells count as missing. Extra cells affect width consistency. The sample has one duplicate and one missing cell: 11/12 cells filled, 3/4 rows distinct and 4/4 rows of consistent width, for **89/100**.

The score says nothing about accuracy, representativeness, ownership or market value. A complete table can still contain incorrect data.
</details>

## Supplier Network

From alpha.3, **Library → Find matching demand** suggests a modality and volume for the selected file. For example, the sample CSV suggests tabular data and four rows. The suggestion stays local and puts matching modalities first among the requests available to your business. Open **Network** directly to start without a file.

Connected features require the supplier API rollout and an approved account. See [IPTO Network](https://github.com/ipto-ai/ipto-network) for CLI and MCP access or the [SDK](https://github.com/ipto-ai/ipto-sdk) to integrate another application.

1. **Connect to Network** checks your session. If prompted, enter the displayed code in the official workspace in your browser and approve only your own device. Cancel or leave the page to stop waiting. Local tools work offline; startup and imports never sign you in.
2. Check **Profile** and **Matches**. Choose **Use in listing** or **New listing**, correct the suggestions and preview exactly what you intend to share. **Create draft** sends those fields to your IPTO workspace. Under **Listings**, check the saved draft and choose **Submit for review** separately. Finish edits in the browser.
3. Open a request to preview a response with an optional listing and price. Track **Responses**, **Drives**, **Offers** and **Orders**. **Refresh** checks for offers and shows an in-app alert. Follow the workspace links to act on invitations, offers or orders. **Sign out** disconnects this desktop session.

Network listings are separate from local DMT offers. The page never attaches files, filenames, paths, fingerprints or quality reports. Keep sensitive details and samples out of the text you enter.

## Prepare the delivery from The Data Merchants

In [Chapter 9 of *The Data Merchants*](https://github.com/ipto-ai/the-data-merchants#try-chapter-9-with-the-tools), a lab needs to know which version of an accountant's work it received. Try the contributor's side with the [fictional finance CSV](https://github.com/ipto-ai/RL-studio/blob/v0.1.0-alpha.2/examples/finance.csv). Use **Download raw file**, then import it into **Library**.

1. Check for **48 rows and three columns**. A complete row can still recommend paying a duplicate invoice. Review the reasoning separately.
2. Choose **Create offer**, use fictional contact details and describe the permitted research use. Export the offer as `finance-offer.json`.
3. Open **Verify delivery**. Compare the offer with the original, then with a copy where you changed one amount. Keep the matching original for [the RL-studio exercise](#train-on-a-verified-delivery).

## Local AI settings

The server connections and assistant guides below are available from alpha.3. Embedded GGUF review remains the default.

In the desktop app, open **Settings → Local AI**. Keep the default embedded Mullama option to choose a GGUF file for each review, or connect to a server on this computer:

- [Download Clowd](https://github.com/local-llm-net/clowd/releases/latest), load a chat model and [start the API server](https://github.com/local-llm-net/clowd/blob/main/documentation/docs/guides/local-tools.md) on port `11435`. Clowd uses its loaded model.
- [Install Mullama CLI](https://github.com/local-llm-net/mullama#install) and run `mullama serve --model llama3.2:1b` on port `8080`. This example may download model weights.

Select the runtime, enter a token if required, then **Check connection** and select a chat model. The app remembers the runtime, port and model locally. Re-enter tokens each session. Only connect to a trusted server: requests go to `127.0.0.1`, but the server can log or forward them.

In **Library**, expand the review summary to inspect the statistics. Choose **Clowd review** or **Mullama review** to request two checks. Advice never changes scores, permissions or offers.

### OpenCode, Claude and ChatGPT

Open **Settings → Assistant integrations** to check common installation locations or rescan. Expand **OpenCode** for the V2 `mcp.servers` example or **Claude** for Desktop and Claude Code instructions. Extract [dmt-cli](https://github.com/ipto-ai/dmt-cli/releases/latest), replace the two paths in the example and ask the assistant to call `dmt_profile`. This shares statistics and a fingerprint for the configured file. A client can send results to its provider.

For **ChatGPT**, select a dataset, return to Settings and review the manual prompt before copying it into a chat. This uses aggregate statistics without the fingerprint. Detection is best effort and never connects accounts.

## Train on a verified delivery

When you have permission for local training, use [RL-studio](https://github.com/ipto-ai/RL-studio) to test how an agent handles new examples. Remove identifying details before creating an offer. Select **Import data → Verify a DMT delivery** in RL-studio, choose your observation and action columns, then open the original labeled file and its matching offer. Verification alone grants no training rights.

## dmt-mobile

[Open standalone DMT Mobile](https://ipto-ai.github.io/dmt-mobile/) to profile files, save a note, draft an offer or verify a delivery without a desktop. Install it on your home screen and wait for **Offline ready** before disconnecting. The [Rust CLI and MCP server](https://github.com/ipto-ai/dmt-cli) can verify the same offer JSON. For an approved transfer to this desktop, use the separate paired flow below.

<img align="right" src="docs/images/mobile.png" width="218" alt="Phone companion with file chooser and message form">

Use a phone as an additional data source. The companion runs in the phone browser and accepts photos, videos, voice notes, documents, exported chats and pasted messages. You choose each item explicitly.

1. Connect both devices to the same trusted LAN or Tailscale network.
2. On the desktop, choose **Mobile → Find network addresses**. Select the desktop's IPv4 address. Leave **Upload only** selected unless you also want to show an offer.
3. Choose **Start session** and scan the QR code. Send one file or message. Keep the original until you confirm the save.
4. On the desktop, **Approve & save** opens a native save dialog. **Reject** discards the pending item. Return to the phone form to send another.
5. Choose **Stop session** to return to the library. Sessions expire after five minutes. A pending item is held in memory and discarded when the session ends.

**Prefer the Tailscale address for encrypted transport.** LAN HTTP is plaintext. Anyone who can reach the listener and has the link can send a file and read the selected offer. Keep the QR code private. Never forward the port.

The paired message form normalizes line breaks to CRLF during multipart submission.
For byte-exact delivery of a standalone note, save it and transfer it as a file.
The [cross-app tests](https://github.com/ipto-ai/dmt-mobile/blob/main/tests/integration.mjs)
exercise standalone mobile downloads, the desktop webview and the compiled Rust CLI.

The separate [dmt-mobile repository](https://github.com/ipto-ai/dmt-mobile) owns the phone interface. A reviewed [template snapshot](src-tauri/mobile.html) ships with dmt, so there is no second service to install.

<br clear="right">

## Direct sales

![An offer for a research license with a dollar price, seller contact, terms and fingerprint](docs/images/offers.png)

**Seller:** Set your USD price, usage scope, contact and delivery terms. Check the title: it defaults to the filename without the extension. Export the offer as JSON and share it directly. The offer includes these public fields, file size, fingerprint and applicable table statistics. File contents, local paths and model advice stay out of the export.

**Buyer:** Open **Verify delivery**, select the JSON and choose the received file. dmt recomputes the fingerprint and compares the recorded statistics. A one-byte edit changes the fingerprint. Renaming a file alone does not. Try it with the synthetic offer in the [buyer walkthrough](docs/buyer-walkthrough.md).

Watch the [captioned demo](docs/demo.webm) (under a minute, synthetic data): it imports the sample CSV, exports an offer, confirms a matching copy and flags a copy with one edited reading.

Offers are unsigned. Confirm the seller's identity, rights and the original fingerprint through a trusted channel. Agree on payment, delivery and enforceable license terms independently. Removing a listing locally cannot revoke a copy you already shared.

## Roadmap: personal data sales

The [mobile seller journey](https://github.com/ipto-ai/dmt-mobile/blob/main/PERSONAL-DATA.md) and [desktop responsibilities](docs/personal-data.md) describe a proposed way to sell a reviewed summary, such as weekly spending totals, while keeping source receipts private. Planned work covers consent, redaction, buyer requests, pricing, sandbox payments, receipts and withdrawal. The current alpha supports direct offers and local verification only.

## npm packages

With Node.js 22+, install directly from the public release. No GitHub login is required.

```sh
# @ipto-ai/dmt downloads and verifies an installer without running it.
npm install -g https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/ipto-ai-dmt-2.0.0-alpha.3.tgz
dmt --help
dmt

# @ipto-ai/dmt-profile exports assess, offer and matches for JavaScript projects.
npm install https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/ipto-ai-dmt-profile-2.0.0-alpha.3.tgz
```

[Package checksums](https://github.com/ipto-ai/dmt/releases/download/v2.0.0-alpha.3/npm-SHA256SUMS) · [Profiling example](packages/dmt-profile/README.md)

## Development

Install [Node.js](https://nodejs.org/) 22.12+ or 24 LTS, Git, current stable [Rust](https://rustup.rs/), [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/), CMake and LLVM/libclang. Windows builds need MSVC C++ Build Tools, a Windows SDK and WebView2. Ensure `git`, `cargo`, `cmake`, `node` and `npm` are on `PATH`. If automatic discovery fails, point `LIBCLANG_PATH` at the directory containing libclang.

From the repository root:

```sh
npm ci
npm run dev
```

The first build downloads dependencies and compiles [Mullama](https://github.com/local-llm-net/mullama) and its pinned llama.cpp sources. Allow time and disk space for native compilation. No weights are bundled or downloaded by dmt. You can use the entire workflow without a model except for **Mullama review**.

| Command | Purpose |
| --- | --- |
| `npm run web` | Preview the UI on localhost. Network access, native dialogs, mobile sessions and inference require Tauri. |
| `npm test` | Test scoring, fingerprinting, the offer contract and the mocked supplier UI in installed Chrome |
| `npm run build:web` | Build the webview assets |
| `npm run screenshots` | Exercise the built UI in installed Chrome and regenerate these screenshots with synthetic data |
| `npm run demo` | Record the captioned import-to-verification demo with the sample CSV to `docs/demo.webm` (re-encoded with `ffmpeg` when installed) |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml` | Test the native companion and network rules |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml phone_browser_transfer -- --ignored` | Send a photo and multilingual note from mobile-sized Chrome to real loopback listeners, check pending approval and test long offers at three widths |
| `npm run build` | Build a desktop package for the current platform |

## Desktop builds

The [Desktop builds workflow](.github/workflows/release.yml) runs on manual dispatch and `v*` tags. Each platform builds from source on its own runner.

| Platform | Architecture | Packages |
| --- | --- | --- |
| Windows | x64 | NSIS `.exe`, `.msi` |
| macOS 12+ | Apple Silicon and Intel | `.dmg` |
| Linux | x64 | `.deb`, `.AppImage` |

Manual builds produce workflow artifacts. A version tag or manual `release_tag` rebuild requires all six installers before attaching them and `SHA256SUMS` to the matching release or creating a draft. Test installation on each target before publishing a stable version. The workflow does not provision signing identities or Apple notarization.

## Storage and migration

**From alpha.3**, open **Storage** to see the workspace size, free disk space, profile and offer counts, and the size of indexed originals. **Open folder** shows the application data directory containing `library/workspace.json`. DMT records filenames, fingerprints, statistics and offers. The **32 MiB limit applies to the workspace records**. Imported files stay in their original locations. Approved phone transfers are saved separately where you choose.

- **Export backup** saves a readable JSON copy of the profiles and offers to a new filename. Store it privately, preferably on another encrypted drive. Back up originals separately. AI preferences, tokens and source file contents are excluded.
- **Restore backup** checks the file and shows the counts before replacing the current library and offers. Export the current workspace first. Restore only trusted copies and verify original files before relying on their records.
- **Remove unlisted profiles** keeps profiles with matching offers. You can also clear profiles, offers or both after reviewing the impact. These operations leave originals, phone downloads, exported copies, AI preferences and existing agreements intact.

The alpha.2 installers use webview storage. On first launch with no native workspace, the new desktop app migrates a valid `dmt.workspace.v1` record and removes the old entry only after the file is saved. **Older builds cannot see the new file.** Close older builds before upgrading. Browser previews still use browser storage and its quota.

Desktop writes use a temporary file in the same folder and replace the workspace after flushing it. If another window changed the file, reopen DMT before retrying. If the workspace is damaged, export a recovery copy before resetting. Preserve unreadable files separately using **Open storage folder**. After reset, restore a known-good backup from **Storage**.

This is a new Tauri workspace. It does not import the former Electron SQLite database, watched folders, model downloads or account settings. Reimport original files manually. Review [security and privacy](SECURITY.md) before using sensitive data.

## Contributing

Pick a [good first issue](https://github.com/ipto-ai/dmt/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or browse [help wanted](https://github.com/ipto-ai/dmt/issues?q=is%3Aopen+label%3A%22help+wanted%22). Comment with your approach before starting. Include `Closes #number` and test evidence in your pull request.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project layout and tests, and [MAINTAINERS.md](MAINTAINERS.md) for who runs the project. The [MIT license](LICENSE) covers the application code. Models and datasets retain their own terms.
