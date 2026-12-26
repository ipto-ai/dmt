import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSize } from "../src/size.js";
import { limit } from "../src/profile.js";

test("file sizes use binary unit names", () => {
  assert.equal(formatSize(0), "0 B");
  assert.equal(formatSize(1023), "1023 B");
  assert.equal(formatSize(1024), "1.0 KiB");
  assert.equal(formatSize(1048575), "1024.0 KiB");
  assert.equal(formatSize(1048576), "1.0 MiB");
  assert.equal(formatSize(64 * 1024 * 1024), "64.0 MiB");
  assert.equal(formatSize(limit), "64.0 MiB");
});
