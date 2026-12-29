# Buyer walkthrough

Try delivery verification alone with the bundled [sample CSV](../examples/observations.csv) and a synthetic [example offer](../examples/observations-offer.json). Everything here is fabricated. The seller, contact and terms are placeholders.

## 1. Export the offer (seller side)

Skip this step to use the example offer as is.

1. Choose **Import files** and select `examples/observations.csv`. The library shows **89/100**, 4 rows, 3 columns and SHA-256 `79674eb9…0229a6`.
2. Choose **Create offer**. Enter the title, price, license, contact and terms from the example offer: `Synthetic coastal observations`, `12.00`, **Research only**, `seller@example.org` and the terms text.
3. Choose **Save offer**, then **Export offer** on the **Offers** tab.

The exported JSON matches `examples/observations-offer.json`:

```json
{
  "version": 1,
  "hash": "79674eb9bf4d3567cf9e5fce02d72021bc6725275aee4a01900301f4400229a6",
  "title": "Synthetic coastal observations",
  "contact": "seller@example.org",
  "license": "Research only",
  "terms": "Synthetic example for the buyer walkthrough. Use for one non-commercial research project. No redistribution. Delivered by direct file transfer.",
  "usdCents": 1200,
  "count": 4,
  "columns": 3,
  "score": 89,
  "bytes": 80
}
```

It holds no filename, path or file contents.

`usdCents` is the price in whole US cents, so `1200` means $12.00. If you write an offer by hand or with a script, use a plain whole number from `1` to `999999999`.

The desktop reads the file with JavaScript's `JSON.parse`, then checks the resulting number, not the original digits:

| `usdCents` in the file   | Desktop                                                                         |
| ------------------------ | ------------------------------------------------------------------------------- |
| `1200`                   | Accepted as 1200                                                                |
| `1200.0` or `1.2e3`      | Accepted as 1200, the same value                                                |
| `1200.5`                 | Refused, not a whole cent                                                       |
| `1200.00000000000000001` | Accepted as 1200, the fraction is too small for a JavaScript number and is lost |

[dmt-cli](https://github.com/ipto-ai/dmt-cli) checks the original digits and refuses the last one. A stricter check on the desktop is still open in [#79](https://github.com/ipto-ai/dmt/issues/79).

## 2. Prepare the deliveries (buyer side)

Make a renamed copy and a copy with one changed byte:

```sh
cp examples/observations.csv delivery-copy.csv
sed 's/North,19/North,18/' delivery-copy.csv > edited.csv
```

`edited.csv` changes the North temperature from `19` to `18`. It still has 80 bytes, 4 rows, 3 columns and a score of 89.

## 3. Verify an unchanged delivery

1. Open **Verify delivery** and select `examples/observations-offer.json`. Review the price, license, terms and seller.
2. Choose **Check file** and select `delivery-copy.csv`.

dmt shows **Fingerprint and statistics match**. The filename is not part of the fingerprint, so renaming the file changes nothing.

## 4. Detect a one-byte change

Choose **Check file** again and select `edited.csv`. dmt shows **Mismatch — check with the seller**.

The size and table statistics are identical, but the SHA-256 is now `c1549061…97bbdad`. Any edit, including a re-saved spreadsheet with different line endings, changes the fingerprint. Ask the seller for the original bytes instead of accepting a near match.

To compare outside dmt, run `sha256sum delivery-copy.csv edited.csv` (or `shasum -a 256` on macOS) and compare the output with the `hash` field in the offer.

## What a match cannot prove

A match proves only that the file you received is byte-identical to the file the offer describes. It does not prove:

- **Who the seller is.** Offers are unsigned. Anyone can write a JSON file with any contact. Confirm the seller and the original fingerprint through a trusted channel.
- **That the seller has the right to license the data.** The rights checkbox is the seller's own statement.
- **That the data is accurate, complete or representative.** The score measures structure only.
- **What you may do with the data.** Usage permission comes from the license and terms, not from the fingerprint.

For example, the sample delivery matches the example offer, but the offer grants **Research only** use for one non-commercial project. Using the same rows to train a commercial model or reselling them is outside that scope, even though verification passes. Agree on a new license with the seller first. dmt does not enforce license scope; planned work to enforce the approved scope at delivery time ([D13](personal-data.md)) is separate.

## Reproduce automatically

`npm test` runs the same steps: it checks that the example offer equals the export of the sample, that a renamed copy matches and that the one-byte change fails with identical statistics.
