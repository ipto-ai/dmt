#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

if (process.argv[2] === "check") {
  const { run } = await import("./check-command.js");
  // Not process.exit(): a long report may still be on its way to a pipe.
  process.exitCode = await run(process.argv.slice(3));
} else await install();

async function install() {
  const assets = JSON.parse(await readFile(new URL("./assets.json", import.meta.url)));
  const os = { win32: "windows", darwin: "macos", linux: "linux" }[process.platform];
  const target = process.argv[2] ?? `${os}-${process.arch}`;
  if (target === "--help" || !Object.hasOwn(assets, target)) {
    console.log(`Usage: dmt check <file.csv>    Find problems in a dataset (dmt check --help)
       dmt [${Object.keys(assets).join("|")}]
Downloads an unsigned desktop installer to the current directory without running it.
Defaults to the current platform when supported.`);
    process.exit(target === "--help" ? 0 : 1);
  }

  const { name, browser_download_url, digest } = assets[target];
  const response = await fetch(browser_download_url);
  if (!response.ok) throw Error(`Download failed: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (`sha256:${createHash("sha256").update(bytes).digest("hex")}` !== digest)
    throw Error("Installer checksum mismatch");
  await writeFile(name, bytes, { flag: "wx", mode: 0o644 });
  console.log(`Verified SHA-256 and saved ${name}. This alpha is unsigned.`);
}
