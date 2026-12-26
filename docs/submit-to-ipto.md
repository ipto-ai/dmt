# Submit to IPTO

**Status: proposal. Nothing here is built in dmt yet.**

Today a seller has to find their own buyer. **Submit to IPTO** adds a second route: the seller sends IPTO a description of their data, and IPTO looks for a buyer. The file stays on their computer. Direct offers stay as they are.

## In dmt

1. Select a file and choose **Submit to IPTO**.
2. Answer a few questions: name, short summary, kind of data, how it was collected, region or language, right to license it, and the lowest acceptable price (optional).
3. Review exactly what the saved file will contain.
4. Save it. Then add it on the IPTO Network, check the filled-in listing and submit it for review.

dmt makes no internet connection for this.

## Rules

- The user starts every submission.
- It is not a sale, or a promise to buy. The screen says so.
- Only data with no personal data, for now.
- Ask for a name. Don't fill in the filename.
- Warn when the same file already has a direct offer: that offer shows the seller's contact.
- Never include file contents, a preview, the filename, a local path or model advice.

## Saved file, version 1

UTF-8 JSON, up to 16 KiB. The network refuses any field not listed here.

| Field | Required | Value |
| --- | --- | --- |
| `format`, `version` | yes | `"ipto-dmt-submission"`, `1` |
| `app` | yes | dmt version |
| `offered_directly` | yes | `true` if a direct offer exists for this fingerprint |
| `file.type` | yes | `csv`, `photo`, `video`, `audio`, `text` or `file` |
| `file.bytes`, `file.sha256` | yes | size and fingerprint |
| `file.rows`, `file.columns`, `file.score` | together, scored CSVs only | from the existing profile |
| `listing.name` | yes | up to 160 characters |
| `listing.modality` | yes | `text`, `speech`, `music`, `image`, `video`, `sensor`, `geospatial`, `tabular`, `code`, `multimodal` or `other` |
| `listing.rights_basis` | yes | `owned`, `licensed`, `consented`, `public_terms` or `mixed` |
| `listing.personal_data` | yes | `"none"` |
| `listing.summary`, `description`, `domain`, `collection_method`, `time_range` | no | text, up to 300, 6,000, 120, 300 and 60 characters |
| `listing.regions`, `listing.languages` | no | lists, such as `["south_asia"]` and `["en", "hi"]` |
| `listing.price_floor_usd` | no | lowest price for the whole file, seen only by the seller and IPTO |

A listing needs a summary and at least one region or language before review, so ask for those too.

```json
{
  "format": "ipto-dmt-submission",
  "version": 1,
  "app": "2.0.0-alpha.2",
  "offered_directly": false,
  "file": { "type": "csv", "bytes": 48210, "sha256": "3f1c0d8a5b7e42960f8d1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f", "rows": 1200, "columns": 3, "score": 89 },
  "listing": {
    "name": "Coastal temperature readings",
    "summary": "Hourly temperature and humidity from three coastal stations",
    "modality": "sensor",
    "regions": ["south_asia"],
    "rights_basis": "owned",
    "personal_data": "none",
    "price_floor_usd": 150
  }
}
```

## Before this

Photo checks come first: blur, darkness, near-duplicates and hidden location, all on the device.
