import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, readTable } from "../src/check.js";
import { run } from "../src/check-command.js";

const table = (text) => readTable(new TextEncoder().encode(text));
const find = (text, options) => check(table(text), options).findings;
const ids = (text, options) => find(text, options).map((x) => x.id);
// Two columns, so every fixture is a valid table; the second never repeats.
const withKey = (name, values) =>
  [`${name},key`, ...values.map((v, i) => `${v},k${i * 7}`)].join("\n");
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test("a clean table has no findings", () => {
  assert.deepEqual(
    ids(
      withKey(
        "reading",
        range(30, (i) => 40 + i),
      ),
    ),
    [],
  );
});

test("missing cells are counted by column, including short rows", () => {
  const found = find("a,b,c\n1,,x\n2,5,y\n3\n");
  const missing = found.filter((x) => x.id === "missing");
  assert.deepEqual(
    missing.map((x) => [x.column, x.count, x.total, x.level]),
    [
      ["b", 2, 3, "fix"],
      ["c", 1, 3, "fix"],
    ],
  );
  assert(found.some((x) => x.id === "uneven" && x.count === 1));
});

test("zeros far below every other reading are flagged; ordinary zeros are not", () => {
  const pressure = [0, 0, 0, ...range(40, (i) => 50 + i)];
  const [zero] = find(withKey("pressure", pressure));
  assert.deepEqual([zero.id, zero.count], ["zero", 3]);
  for (const ordinary of [
    [0, 0, 0, ...range(40, (i) => i + 1)], // counts
    [...range(20, () => 0), ...range(20, () => 255)], // black and white pixels
    [-5, 0, 0, ...range(40, (i) => 50 + i)], // temperatures
  ])
    assert(!ids(withKey("x", ordinary)).includes("zero"));
  assert.deepEqual(
    ids(withKey("pressure", pressure), { label: "pressure" }),
    [],
  );
});

test("stand-in values are flagged, but NA among country codes is not", () => {
  const [found] = find(withKey("age", [31, "N/A", 44, -999, 52]));
  assert.deepEqual([found.id, found.count], ["placeholder", 2]);
  assert.deepEqual(ids(withKey("country", ["NA", "ZA", "BW", "IN", "SG"])), []);
});

test("a constant column is flagged", () => {
  assert.deepEqual(
    ids(
      withKey(
        "site",
        range(6, () => "north"),
      ),
    ),
    ["constant"],
  );
});

test("emails and phone numbers are flagged; similar values are not", () => {
  assert.deepEqual(
    ids(withKey("contact", ["a@example.org", "none given", "call later"])),
    ["email"],
  );
  assert.deepEqual(
    ids(withKey("tel", ["+1 (555) 010-0199", "555-010-0142", "call later"])),
    ["phone"],
  );
  assert.deepEqual(
    ids(
      withKey("other", [
        "2026-12-26 10",
        "978-3-16-148410-0",
        "192.168.100.200",
        "12.34567 -98.7654",
        "1234567890",
        "1234567890.12",
      ]),
    ),
    [],
  );
});

test("repeated rows are found even when a row number hides them", () => {
  const rows = ["red,4", "blue,5", "red,4", "green,6"];
  assert(ids(`colour,n\n${rows.join("\n")}`).includes("duplicate"));
  const numbered = rows.map((row, i) => `${i},${row}`).join("\n");
  const found = find(`,colour,n\n${numbered}`);
  assert.deepEqual(
    found.map((x) => x.id),
    ["header", "duplicate"],
  );
  // A real identifier still tells rows apart.
  assert(!ids(`id,colour\n81,red\n14,red\n52,red\n`).includes("duplicate"));
});

test("repeated column names are reported and stay distinct", () => {
  const { names, repaired } = table("a,a,\n1,2,3\n");
  assert.deepEqual(names, ["a", "a (2)", "Column 3"]);
  assert.equal(repaired, 2);
});

test("a label adds contradiction and rare-answer checks", () => {
  const rows = [...range(20, (i) => `${i * 3},yes`), "0,no"];
  const found = find(`x,sold\n${rows.join("\n")}`, { label: "sold" });
  assert.deepEqual(
    found.map((x) => [x.id, x.count]),
    [
      ["conflict", 1],
      ["rare", 1],
    ],
  );
  assert.throws(() => find("a,b\n1,2", { label: "c" }), /label column/);
});

test("rows shared with a test set are found, whatever the column order", () => {
  const train = "a,b\n1,x\n2,y\n5,z\n";
  const [leak] = find(train, { test: table("b,a\nx,1\nq,9\n") });
  assert.deepEqual([leak.id, leak.count, leak.total], ["leak", 1, 2]);
  assert.throws(
    () => find(train, { test: table("a,c\n1,x\n") }),
    /different columns/,
  );
});

test("a label with many distinct answers does not overflow", () => {
  const rows = range(200000, (i) => `${i * 3},${i * 2 + 5}`).join("\n");
  assert.deepEqual(ids(`a,b\n${rows}`, { label: "b" }), []);
});

test("one very long cell is checked quickly", () => {
  const long = "a".repeat(2_000_000);
  const started = performance.now();
  assert.deepEqual(ids(withKey("note", [`${long}@`, long, "b"])), []);
  assert(performance.now() - started < 3000);
});

test("unreadable tables explain what to fix", () => {
  assert.throws(() => table(""), /empty/);
  assert.throws(() => table("a,b\n"), /no records/);
  assert.throws(() => table("a;b\n1;2\n"), /Only one column/);
  assert.throws(() => table('a,b\n1,"2\n'), /not closed/);
  assert.throws(() => readTable(new Uint8Array([97, 44, 255])), /not UTF-8/);
});

async function command(...args) {
  const out = [];
  const err = [];
  const code = await run(args, {
    out: (x) => out.push(x),
    err: (x) => err.push(x),
  });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

test("the command prints, saves and grades a report without cell contents", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "dmt-check-"));
  t.after(() => rm(dir, { recursive: true }));
  const file = join(dir, "people.csv");
  await writeFile(
    file,
    "contact,<b>@team</b>\u001b[31m\nsecret@example.org,\nsecret@example.org,\n",
  );
  const output = join(dir, "report.md");

  const text = await command(file, "--output", output);
  assert.equal(text.code, 0);
  assert.match(text.out, /Fix first \(3\)/);
  assert(!text.out.includes("\u001b"));
  const saved = await readFile(output, "utf8");
  assert.match(saved, /SHA-256/);
  assert(!saved.includes("<b>") && !saved.includes("@team"));

  const json = await command(file, "--json");
  assert.equal(JSON.parse(json.out).version, 1);
  for (const report of [text.out, saved, json.out]) {
    assert(!report.includes("secret"));
    assert(!report.includes(dir));
  }

  const again = await command(file, "--output", output);
  assert.equal(again.code, 2);
  assert.match(again.err, /already exists/);
  assert.equal((await command(file, "--fail-on", "fix")).code, 1);
});

test("--fail-on separates the two levels", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "dmt-check-"));
  t.after(() => rm(dir, { recursive: true }));
  const file = join(dir, "sites.csv");
  await writeFile(
    file,
    withKey(
      "site",
      range(6, () => "north"),
    ),
  );
  assert.equal((await command(file, "--fail-on", "fix")).code, 0);
  assert.equal((await command(file, "--fail-on", "check")).code, 1);
});

test("bad arguments exit with 2 and say why", async () => {
  const sample = "examples/observations.csv";
  for (const [args, reason] of [
    [[], /Name one CSV/],
    [["missing.csv"], /not found/],
    [["examples"], /not a folder/],
    [[sample, "--fail-on", "never"], /takes/],
    [[sample, "--label", "nope"], /This file has/],
    [[sample, "--nope"], /nope/],
  ]) {
    const { code, err } = await command(...args);
    assert.equal(code, 2);
    assert.match(err, reason);
  }
  assert.equal((await command("--help")).code, 0);
});
