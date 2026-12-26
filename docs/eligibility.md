# Personal data eligibility (D03)

Part of the [desktop responsibilities](personal-data.md) for personal data sales. These rules decide whether an item in a private collection can advance to preparation. They do not authorize a listing, a disclosure or a payment. The desktop remains authoritative; the phone only submits a declaration.

The contract is implemented in [`src/eligibility.js`](../src/eligibility.js) and exercised with fabricated declarations in [`tests/eligibility.test.js`](../tests/eligibility.test.js). `screen(declaration)` returns `eligible`, `held` or `excluded` with reason codes and guidance. It reads only the declaration, never file content, and never echoes declaration fields. Only `eligible` items have `canAdvance: true`.

## Allowed pilot set

All of the following must hold:

- The contributor explicitly selected the item on the paired device (`selection: "explicit"`) and the transfer completed.
- The category is a low-risk summary: `diary`, `spending-summary` or `activity-summary`.
- The contributor authored the record (`authorship: "self"`) and it describes only them (`subjects: "self"`).
- The contributor confirmed on the desktop that they are an adult (`adult: true`).
- The item contains none of the excluded categories below.

## Exclusion list

These are never eligible in the pilot, whatever else the declaration says:

| Code | Covers |
| --- | --- |
| `minor` | Data from or about anyone under 18, or a contributor who is not a confirmed adult. |
| `correspondence` | Other people's private messages, shared conversations and group chats. |
| `location-trace` | Precise location history or geotagged sequences. |
| `health` | Medical, mental health or fitness records that reveal a condition. |
| `biometric` | Face, voice, fingerprint or other biometric templates. |
| `identity-document` | Passports, licences, national IDs and their scans. |
| `secret` | Passwords, keys, recovery codes and tokens. |
| `financial-account` | Account or card numbers, statements and raw receipts. |

Passively monitored data (anything not explicitly selected, such as background capture) is excluded as `passive-collection`. Records shared with or written by someone else are excluded as `not-self-authored`; records about other people as `other-people`.

## Escalation path

An item with ambiguous rights is `held`: it stays in the private collection, cannot advance and is never shared. The desktop shows the guidance for each reason. The contributor can either remove the item or, on the desktop, correct the declaration (for example confirm authorship), which is screened again from scratch. Nothing is inferred from content and nothing advances automatically. If a maintainer review is needed, share only the reason codes, never the item.

A denied permission, disconnection or cancelled transfer is held as `transfer-incomplete`: nothing is added to the collection and the contributor can retry.

## Decision table

The first four rows stop screening immediately. The remaining rows are all checked and every matching reason is reported; any excluded reason makes the outcome excluded.

| Declaration | Outcome | Reason |
| --- | --- | --- |
| Not an object, wrong `version`, malformed `contains` | excluded | `invalid-declaration` |
| `selection` other than `"explicit"` | excluded | `passive-collection` |
| `selection` missing | held | `not-selected` |
| `transfer` is `denied`, `disconnected`, `cancelled` or missing | held | `transfer-incomplete` |
| Category or `contains` in the exclusion list | excluded | `prohibited-category` |
| Category not in the allowed set | held | `unknown-category` |
| Minor, or `adult: false` | excluded | `minor` |
| `adult` not confirmed | held | `adult-unconfirmed` |
| `authorship` is `shared` or `third-party` | excluded | `not-self-authored` |
| `authorship` unknown or missing | held | `ownership-unknown` |
| `subjects: "others"` | excluded | `other-people` |
| `subjects` unknown or missing | held | `subjects-unknown` |
| All allowed conditions met | eligible | none |

## Example

The fictional spending diary from the roadmap: four weekly spending summaries for one researcher, with no raw receipts or account data.

**Before:** any imported profile could be turned into an offer; nothing distinguished the diary from a shared conversation or a child's notes.

**After:** the four items are screened before preparation.

| Fabricated item | Declaration | Outcome |
| --- | --- | --- |
| Self-authored spending diary | `spending-summary`, `self`, `self`, adult | eligible, advances |
| Shared conversation | `correspondence`, `shared`, `others` | excluded: `prohibited-category`, `not-self-authored`, `other-people` |
| Minor's diary | `diary`, `adult: false`, contains `minor` | excluded: `minor` |
| Diary with unknown ownership | `diary`, `authorship: "unknown"` | held: `ownership-unknown`, stays private |

Run `npm test` to check these cases.
