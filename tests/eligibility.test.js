import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, screen } from "../src/eligibility.js";

// Fabricated declarations only. The diary is the roadmap's fictional
// spending diary: four weekly summaries for one researcher.
const diary = {
  version: 1,
  selection: "explicit",
  transfer: "complete",
  category: "spending-summary",
  authorship: "self",
  subjects: "self",
  adult: true,
  contains: [],
  note: "Week 1-4 totals for Example Researcher",
};
const fixtures = {
  diary,
  conversation: {
    ...diary,
    category: "correspondence",
    authorship: "shared",
    subjects: "others",
  },
  minor: { ...diary, category: "diary", adult: false, contains: ["minor"] },
  unknownOwner: { ...diary, category: "diary", authorship: "unknown" },
};

test("only the self-authored diary can advance", () => {
  const items = Object.entries(fixtures).map(([id, declaration]) => ({
    id,
    declaration,
  }));
  assert.deepEqual(
    advance(items).map((i) => i.id),
    ["diary"],
  );
  assert.deepEqual(screen(diary).reasons, []);
  const c = screen(fixtures.conversation);
  assert.equal(c.outcome, "excluded");
  assert.deepEqual(c.reasons, [
    "prohibited-category",
    "not-self-authored",
    "other-people",
  ]);
  const m = screen(fixtures.minor);
  assert.equal(m.outcome, "excluded");
  assert(m.reasons.includes("minor"));
  const u = screen(fixtures.unknownOwner);
  assert.equal(u.outcome, "held");
  assert.equal(u.canAdvance, false);
  assert.deepEqual(u.reasons, ["ownership-unknown"]);
  assert.equal(u.guidance.length, 1);
});

test("unselected, passive and interrupted items stay private", () => {
  for (const transfer of ["denied", "disconnected", "cancelled", undefined]) {
    const r = screen({ ...diary, transfer });
    assert.deepEqual([r.outcome, r.reasons], ["held", ["transfer-incomplete"]]);
  }
  const { selection, ...unselected } = diary;
  assert.deepEqual(screen(unselected).reasons, ["not-selected"]);
  for (const selection of ["passive", "background", true]) {
    const r = screen({ ...diary, selection });
    assert.deepEqual(
      [r.outcome, r.reasons],
      ["excluded", ["passive-collection"]],
    );
  }
});

test("ambiguous rights are held and prohibited content is excluded", () => {
  const held = [
    [{ category: "photos" }, "unknown-category"],
    [{ adult: null }, "adult-unconfirmed"],
    [{ subjects: undefined }, "subjects-unknown"],
    [{ authorship: "found" }, "ownership-unknown"],
  ];
  for (const [patch, reason] of held) {
    const r = screen({ ...diary, ...patch });
    assert.deepEqual([r.outcome, r.reasons], ["held", [reason]]);
  }
  for (const tag of ["health", "location-trace", "financial-account"]) {
    const r = screen({ ...diary, contains: [tag] });
    assert.deepEqual(
      [r.outcome, r.reasons],
      ["excluded", ["prohibited-category"]],
    );
  }
  assert.equal(
    screen({ ...diary, authorship: "third-party" }).outcome,
    "excluded",
  );
});

test("malformed declarations are refused without echoing input", () => {
  for (const d of [
    null,
    "diary",
    { ...diary, version: 2 },
    { ...diary, contains: "minor" },
    { ...diary, contains: ["unrecognized"] },
    { ...diary, contains: [null] },
  ]) {
    const r = screen(d);
    assert.deepEqual(
      [r.outcome, r.reasons],
      ["excluded", ["invalid-declaration"]],
    );
  }
  for (const d of Object.values(fixtures))
    assert(!JSON.stringify(screen(d)).includes("Example Researcher"));
});
