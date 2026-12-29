# Release plan

[Changelog](CHANGELOG.md) · [Published releases](https://github.com/ipto-ai/dmt/releases) · [All IPTO projects](https://github.com/ipto-ai/.github/blob/main/RELEASES.md)

The [alpha.3 integration release](https://github.com/ipto-ai/dmt/releases/tag/v2.0.0-alpha.3) adds the supplier workspace, storage and assistant settings. The original milestones below track outstanding work separately. See the changelog for what shipped.

## [v2.0.0-alpha.3](https://github.com/ipto-ai/dmt/milestone/1) — Review and recover a delivery

Cancel a native save without losing the upload. Explain changed bytes separately from inconsistent statistics, and show every field before export.

- [#21: Preview every public field before export](https://github.com/ipto-ai/dmt/issues/21)
- [#22: Distinguish a file mismatch from inconsistent seller statistics](https://github.com/ipto-ai/dmt/issues/22)
- [#28: Preserve a pending upload when the native save dialog is cancelled](https://github.com/ipto-ai/dmt/issues/28)

## [v2.0.0-alpha.4](https://github.com/ipto-ai/dmt/milestone/2) — Make offers portable

Validate a sample against a published schema, compare the paired template with mobile and warn before offering location-bearing photos.

- [#20: Publish a versioned JSON Schema for offer v1](https://github.com/ipto-ai/dmt/issues/20)
- [#29: Automate comparison with a pinned mobile template release](https://github.com/ipto-ai/dmt/issues/29)
- [#16: Warn before offering photos with location metadata](https://github.com/ipto-ai/dmt/issues/16)

## Before publishing

Run repository tests and the affected interoperability checks. Test the distributed artifact on supported platforms, record known limitations, and verify the release downloads and checksums. Reconcile contributor credit, move only shipped changes from Unreleased into a dated entry, link the tag and move unfinished issues before closing the milestone.
