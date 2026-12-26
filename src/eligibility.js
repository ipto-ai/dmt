// Pilot eligibility for personal data collections (D03). See docs/eligibility.md.
// Decisions use only the contributor's explicit declaration, never file content.
export const eligibilityVersion = 1;

// Low-risk summaries a consenting adult authored about themselves.
export const allowedCategories = [
  "diary",
  "spending-summary",
  "activity-summary",
];

// Never eligible in the pilot, whatever the declaration says.
export const prohibitedCategories = [
  "minor",
  "correspondence",
  "location-trace",
  "health",
  "biometric",
  "identity-document",
  "secret",
  "financial-account",
];

export const transfers = ["complete", "denied", "disconnected", "cancelled"];

// Outcomes: eligible may advance to preparation; held stays private until the
// desktop owner resolves the escalation; excluded stays private permanently.
const hold = {
  "not-selected": "Select the item explicitly on the paired device.",
  "transfer-incomplete":
    "Retry the transfer; nothing was added to the collection.",
  "unknown-category": "Choose an allowed pilot category or remove the item.",
  "ownership-unknown": "Confirm you authored the record or remove it.",
  "subjects-unknown": "Confirm the record describes only you or remove it.",
  "adult-unconfirmed": "Confirm you are an adult on the desktop.",
};
const exclude = {
  "invalid-declaration":
    "The declaration is malformed or uses another version.",
  "passive-collection": "Passively monitored data is never collected.",
  "prohibited-category": "This category is outside the pilot.",
  "not-self-authored": "Only records you authored yourself can be sold.",
  "other-people": "Records about other people cannot be sold.",
  minor: "Data from or about minors cannot be sold.",
};

function decide(reasons) {
  const outcome = reasons.some((r) => r in exclude)
    ? "excluded"
    : reasons.length
      ? "held"
      : "eligible";
  return {
    version: eligibilityVersion,
    outcome,
    canAdvance: outcome === "eligible",
    reasons,
    guidance: reasons.map((r) => exclude[r] ?? hold[r]),
  };
}

// declaration: { version, selection: "explicit", transfer, category,
//   authorship: "self" | "shared" | "third-party" | "unknown",
//   subjects: "self" | "others" | "unknown", adult: true | false | null,
//   contains: [prohibited category, ...] }
// Unknown fields are ignored and never echoed in the result.
export function screen(d) {
  if (
    !d ||
    typeof d !== "object" ||
    d.version !== eligibilityVersion ||
    (d.contains !== undefined &&
      (!Array.isArray(d.contains) ||
        d.contains.some((tag) => !prohibitedCategories.includes(tag))))
  )
    return decide(["invalid-declaration"]);
  if (d.selection !== undefined && d.selection !== "explicit")
    return decide(["passive-collection"]);
  if (d.selection !== "explicit") return decide(["not-selected"]);
  if (d.transfer !== "complete") return decide(["transfer-incomplete"]);

  const reasons = [];
  const contains = d.contains ?? [];
  if (
    prohibitedCategories.includes(d.category) ||
    contains.some((c) => c !== "minor" && prohibitedCategories.includes(c))
  )
    reasons.push("prohibited-category");
  else if (!allowedCategories.includes(d.category))
    reasons.push("unknown-category");
  if (d.category === "minor" || contains.includes("minor") || d.adult === false)
    reasons.push("minor");
  else if (d.adult !== true) reasons.push("adult-unconfirmed");
  if (d.authorship === "shared" || d.authorship === "third-party")
    reasons.push("not-self-authored");
  else if (d.authorship !== "self") reasons.push("ownership-unknown");
  if (d.subjects === "others") reasons.push("other-people");
  else if (d.subjects !== "self") reasons.push("subjects-unknown");
  return decide(reasons);
}

// Only eligible items leave the private collection for preparation.
export function advance(items) {
  return items.filter((item) => screen(item.declaration).canAdvance);
}
