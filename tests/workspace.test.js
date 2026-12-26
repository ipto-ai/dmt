import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "../src/workspace.js";
import { assess } from "../src/profile.js";

const from = (raw) => load(() => ({ getItem: () => raw }));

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
