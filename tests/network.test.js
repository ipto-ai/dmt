import { test } from "node:test";
import assert from "node:assert/strict";
import { addressHint } from "../src/network.js";

test("address hints cover both ends of each range", () => {
  for (const ip of ["100.64.0.0", "100.127.255.255"])
    assert.match(addressHint(ip), /^shared range/);
  for (const ip of [
    "10.0.0.0",
    "10.255.255.255",
    "172.16.0.0",
    "172.31.255.255",
    "192.168.0.0",
    "192.168.255.255",
  ])
    assert.match(addressHint(ip), /^private range/);
  for (const ip of [
    "100.63.255.255",
    "100.128.0.0",
    "172.15.255.255",
    "172.32.0.0",
    "192.169.0.0",
  ])
    assert.equal(addressHint(ip), "unrecognized range");
});

test("hints do not claim encryption", () => {
  for (const ip of ["100.64.0.1", "192.168.1.10"])
    assert.doesNotMatch(addressHint(ip), /encrypt|secure|verified/i);
});
