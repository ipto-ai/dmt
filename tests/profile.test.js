import { test } from "node:test";
import assert from "node:assert/strict";
import { assess, offer, matches, unscored, statistics, termsLimit, termsCount } from "../src/profile.js";
import { readFile } from "node:fs/promises";
import { inspect } from "node:util";

test("the quickstart sample matches the documented score", async () => {
  const bytes = await readFile("examples/observations.csv");
  const p = await assess(new File([bytes], "observations.csv"));
  assert.equal(p.score, 89);
  assert.equal(p.missing, 1);
  assert.equal(p.duplicates, 1);
});

test("message profiles omit content and private metrics from offers", async () => {
  const p = await assess(new File(["private text\nline two"], "message.txt"));
  assert.equal(p.lines, 2);
  assert.equal(p.characters, 21);
  assert(!JSON.stringify(p).includes("private text"));
  const listing = offer({ ...terms, ...p });
  assert(!("lines" in listing || "characters" in listing));
});

const csv = new File(['id,label\n1,"NY, USA"\n1,"NY, USA"\n2\n'], "cities.csv");
const terms = {
  version: 1,
  title: "Cities",
  license: "Research only",
  terms: "One project",
  contact: "seller@example.org",
  usdCents: 1200,
};
test("CSV respects quoted commas and counts duplicates, blanks and uneven rows", async () => {
  const p = await assess(csv);
  assert.deepEqual(
    [p.count, p.columns, p.duplicates, p.irregular, p.missing, p.score],
    [3, 2, 1, 1, 1, 72],
  );
  assert.equal(JSON.stringify(p).includes("NY"), false);
});
test("bad headers and invalid quoted records fail", async () => {
  for (const text of ["a,a\n1,2", " ,b\n1,2", 'a,b\n1,"2', "a,b\n"]) {
    await assert.rejects(assess(new File([text], "bad.csv")));
  }
});
test("offers omit filenames and private fields; delivery is byte-exact", async () => {
  const p = await assess(csv);
  const o = offer({ ...p, ...terms, secret: "private" });
  assert(!("name" in o || "secret" in o));
  assert(matches(o, p));
  assert(!matches(o, await assess(new File([csv, "\n"], "other.csv"))));
  for (const patch of [
    { version: 2 },
    { score: null },
    { usdCents: -5 },
    { hash: "abc" },
    { contact: "" },
    { terms: "x".repeat(801) },
  ])
    assert.throws(() => offer({ ...o, ...patch }));
});
test("media and messages can be verified without pretending to be tables", async () => {
  for (const name of ["photo.heic", "video.mp4", "message.txt", "voice.m4a"]) {
    const p = await assess(new File(["abc"], name));
    assert.equal(
      p.hash,
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    assert.equal(p.score, null);
    assert(matches(offer({ ...terms, ...p }), p));
  }
});

test("only an unscored CSV gets an explanation", async () => {
  const limit = 8 * 1024 * 1024;
  const sized = (n) => "a,b\n1," + "x".repeat(n - 6);
  const atLimit = await assess(new File([sized(limit)], "edge.csv"));
  assert.equal(atLimit.bytes, limit);
  assert.equal(atLimit.score, 100);
  assert.equal(unscored(atLimit), "");
  const over = await assess(new File([sized(limit + 1)], "BIG.CSV"));
  assert.equal(over.score, null);
  assert.match(unscored(over), /8 MiB scoring limit/);
  assert.equal(offer({ ...terms, ...over }).score, null);
  const phone = await assess(new File(["a,a\n1,2"], "phone.csv"), false);
  assert.match(unscored(phone), /could not be read as a table/);
  for (const name of ["clip.mp4", "report.pdf", "csv"])
    assert.equal(unscored(await assess(new File(["abc"], name))), "");
});

test("CSV errors suggest one fix and never quote the file", async () => {
  const secret = "4111-1111-SECRET";
  for (const [content, message, cause] of [
    ["\n\n", /is empty/, "empty"],
    [`${secret}\n1`, /Only one column/, "columns"],
    [`${secret};b\n1;2`, /semicolons/, "columns"],
    [`${secret}, \n1,2`, /Column 2 has no name/, "blank-header"],
    [
      `a,${secret},${secret}\n1,2,3`,
      /Columns 2 and 3 have the same name/,
      "repeated-header",
    ],
    [`${secret},b\n`, /no records/, "no-records"],
    [`a,b\n1,"${secret}`, /quoted value/, "MissingQuotes"],
    [`a,b\n1,"${secret}"x\n`, /quoted value/, "InvalidQuotes"],
    [
      Uint8Array.of(...Buffer.from(`${secret},b\n`), 0xff),
      /not UTF-8/,
      "encoding",
    ],
    [Buffer.from(`${secret},b\n1,2`, "utf16le"), /not UTF-8/, "encoding"],
  ])
    await assert.rejects(assess(new File([content], "bad.csv")), (e) => {
      assert.match(e.message, message);
      assert.equal(e.cause, cause);
      assert(!inspect(e).includes(secret));
      return true;
    });
});

test("the model reads only allowlisted statistics", async () => {
  const privateFields = { path: "/home/me/x.csv", note: "SECRET" };
  assert.deepEqual(statistics({ ...(await assess(csv)), ...privateFields }), {
    type: "Table",
    bytes: csv.size,
    count: 3,
    columns: 2,
    missing: 1,
    duplicates: 1,
    irregular: 1,
    score: 72,
    scores: [83.3, 66.7, 66.7],
  });
  const photo = { type: "Photo", bytes: 9, width: 4, height: 3 };
  assert.deepEqual(
    statistics({
      ...photo,
      name: "SECRET.jpg",
      hash: "abc",
      score: null,
      ...privateFields,
    }),
    photo,
  );
  assert.deepEqual(statistics({ type: "SECRET", bytes: "SECRET" }), {
    type: "File",
  });
});

test("buyer walkthrough: sample offer, renamed copy and one-byte change", async () => {
  const bytes = await readFile("examples/observations.csv");
  const text = await readFile("examples/observations-offer.json", "utf8");
  const listing = offer(JSON.parse(text));
  const { title, contact, license, terms: usage, usdCents } = listing;
  const exported = offer({
    ...(await assess(new File([bytes], "observations.csv"))),
    version: 1,
    title,
    contact,
    license,
    terms: usage,
    usdCents,
  });
  assert.equal(JSON.stringify(exported, null, 2), text.trimEnd());
  const renamed = await assess(new File([bytes], "delivery-copy.csv"));
  assert(matches(listing, renamed));
  const edited = Buffer.from(bytes.toString().replace("North,19", "North,18"));
  assert.equal(edited.length, bytes.length);
  const changed = await assess(new File([edited], "observations.csv"));
  assert.deepEqual(
    [changed.count, changed.columns, changed.score, changed.bytes],
    [listing.count, listing.columns, listing.score, listing.bytes],
  );
  assert.notEqual(changed.hash, listing.hash);
  assert(!matches(listing, changed));
  assert.equal(listing.license, "Research only");
});

// Records current behaviour, not a goal: JSON.parse drops a fraction too small
// for a JavaScript number before offer() sees it. If a stricter check on the
// raw file is added, update this and docs/buyer-walkthrough.md (#79).
test("offer import checks usdCents after JSON.parse, not the original digits", async () => {
  const text = await readFile("examples/observations-offer.json", "utf8");
  const read = (price) => {
    const edited = text.replace('"usdCents": 1200', `"usdCents": ${price}`);
    assert(edited.includes(`"usdCents": ${price},`));
    return offer(JSON.parse(edited)).usdCents;
  };
  for (const price of ["1200", "1200.0", "1.2e3", "1200.00000000000000001"])
    assert.equal(read(price), 1200, price);
  for (const price of ["1200.5", "1200.000000000001", '"1200"'])
    assert.throws(() => read(price), /Invalid DMT offer or price/, price);
});

test("terms count shares the offer limit and announces only near it", () => {
  const listing = (n) =>
    offer({
      ...terms,
      hash: "a".repeat(64),
      bytes: 10,
      count: null,
      columns: null,
      score: null,
      terms: "x".repeat(n),
    });
  assert.equal(termsLimit, 800);
  assert.equal(termsCount("x".repeat(799)).remaining, 1);
  assert.equal(
    termsCount("x".repeat(799)).announce,
    "10 characters or fewer left.",
  );
  assert.equal(termsCount("x".repeat(800)).remaining, 0);
  assert.equal(
    termsCount("x".repeat(800)).announce,
    "Character limit reached.",
  );
  assert.equal(termsCount("x".repeat(801)).remaining, -1);
  assert.equal(termsCount("x".repeat(801)).label, "1 character over the limit");
  assert.doesNotThrow(() => listing(799));
  assert.doesNotThrow(() => listing(800));
  assert.throws(() => listing(801), /Invalid DMT offer/);
  // Emoji count as two UTF-16 units, like the textarea maxlength.
  const pasted = "x".repeat(796) + "📦🔒";
  assert.equal(termsCount(pasted).remaining, 0);
  assert.equal(termsCount(pasted + "x").remaining, -1);
  // Far from the limit nothing is announced, and the announcement stays
  // stable within a step instead of reading out each character.
  assert.equal(termsCount("x".repeat(100)).announce, "");
  assert.equal(
    termsCount("x".repeat(760)).announce,
    termsCount("x".repeat(770)).announce,
  );
  // A new offer starts with empty terms.
  assert.equal(termsCount("").label, "800 characters left of 800");
  assert.equal(termsCount(undefined).remaining, 800);
});

test("quoted CRLF line breaks stay inside one CSV record", async () => {
  const note = '"Coffee with ""Sam""\r\nand a bagel"';
  const diary = new File(
    [
      `date,amount,note\r\n2026-01-03,4.50,${note}\r\n` +
        `2026-01-04,4.50,${note}\r\n2026-01-05,,Bus fare\r\n`,
    ],
    "spending.csv",
  );
  const p = await assess(diary);
  assert.deepEqual(
    [p.count, p.columns, p.duplicates, p.irregular, p.missing],
    [3, 3, 0, 0, 1],
  );
  assert.deepEqual(p.scores, [88.9, 100, 100]);
  assert.equal(p.score, 96);
  assert.equal(JSON.stringify(p).includes("Sam"), false);
});
