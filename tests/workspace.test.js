import { test } from "node:test";
import assert from "node:assert/strict";
import { load, repository, key, restoreData } from "../src/workspace.js";
import { assess } from "../src/profile.js";

const from = (raw) => load(() => ({ getItem: () => raw }));

test("migrate only after a successful write and never replace newer records", async () => {
  const note = await assess(new File(["hello"], "hello.txt"));
  const raw = JSON.stringify({ files: [note], offers: [] });
  const old = new Map([
    [key, raw],
    ["other", "keep"],
  ]);
  const storage = () => ({
    getItem: (k) => old.get(k) ?? null,
    removeItem: (k) => old.delete(k),
  });
  let snapshot = { raw: null, revision: null },
    fail = true;
  const native = async (command, args) => {
    if (command === "workspace_read") return snapshot;
    assert.equal(command, "workspace_write");
    assert.equal(old.get(key), raw);
    assert.equal(args.expected, null);
    if (fail) throw Error("disk full");
    snapshot = { raw: args.data, revision: "a" };
    return "a";
  };
  assert.equal(
    (await repository(native, storage).open()).problem,
    "unavailable",
  );
  assert.equal(old.get(key), raw);
  fail = false;
  assert.deepEqual((await repository(native, storage).open()).store.files, [
    note,
  ]);
  assert.equal(old.has(key), false);
  assert.equal(old.get("other"), "keep");
  old.set(key, "{");
  assert.deepEqual((await repository(native, storage).open()).store.files, [
    note,
  ]);
  assert.equal(old.get(key), "{");
});

test("a damaged legacy workspace stays available for recovery", async () => {
  const db = repository(
    async (cmd) => {
      assert.equal(cmd, "workspace_read");
      return { raw: null, revision: null };
    },
    () => ({ getItem: () => "{broken" }),
  );
  assert.deepEqual(await db.open(), { problem: "damaged", raw: "{broken" });
});

test("restore validates every profile and strips unrelated values", async () => {
  const note = await assess(new File(["hello"], "hello.txt"));
  const raw = (files) =>
    JSON.stringify({ files, offers: [], token: "private" });
  assert.deepEqual(restoreData(raw([{ ...note, contents: "secret" }])), {
    version: 1,
    files: [note],
    offers: [],
  });
  for (const files of [
    [note, note],
    [{ ...note, hash: "x" }],
    [{ ...note, bytes: -1 }],
    [{ ...note, lines: "abc" }],
  ])
    assert.throws(() => restoreData(raw(files)), /Invalid/);
  assert.throws(
    () => restoreData('{"version":2,"files":[],"offers":[]}'),
    /Unsupported/,
  );
});

test("a failed browser write can be retried; stale updates are rejected", async () => {
  let value = null,
    full = true;
  const db = repository(null, () => ({
    getItem: () => value,
    setItem: (_, data) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      value = data;
    },
  }));
  const { store } = await db.open();
  await assert.rejects(db.write(store), /storage full/);
  assert.equal(value, null);
  full = false;
  await db.write(store);
  value = "changed elsewhere";
  await assert.rejects(db.write(store), /another window/);
  assert.equal(value, "changed elsewhere");
});

test("new and valid workspaces open", async () => {
  assert.deepEqual(from(null).store, { files: [], offers: [] });
  const table = await assess(new File(["a,b\n1,2"], "table.csv"));
  const note = await assess(new File(["hello"], "note.txt"));
  const offers = [
    {
      ...table,
      version: 1,
      title: "Table",
      license: "Research only",
      terms: "One project",
      contact: "seller@example.org",
      usdCents: 100,
    },
  ];
  const saved = JSON.parse(JSON.stringify({ files: [table, note], offers }));
  assert.deepEqual(from(JSON.stringify(saved)).store, saved);
});

test("damaged records are reported with their original text", () => {
  for (const raw of [
    "",
    "{broken",
    "null",
    "[]",
    '{"files":[]}',
    '{"files":[null],"offers":[]}',
    '{"files":[{"name":"a.csv","hash":"x","bytes":1,"scores":[1]}],"offers":[]}',
    '{"files":[],"offers":[{"title":"private"}]}',
  ])
    assert.deepEqual(from(raw), { problem: "damaged", raw });
});

test("unsupported versions and unavailable storage are distinct", () => {
  const raw = '{"version":2,"files":[],"offers":[]}';
  assert.deepEqual(from(raw), { problem: "version", raw });
  const blocked = () => {
    throw Error("denied");
  };
  assert.deepEqual(load(blocked), { problem: "unavailable" });
});
