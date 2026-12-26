// Record a captioned import-to-verification demo with the sample CSV.
// Output: docs/demo.webm. Synthetic data only; no mobile session is started.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, readFile, rename, rm } from "node:fs/promises";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const out = "docs/demo.webm";
const tmp = "docs/.demo-video";
const size = { width: 1280, height: 800 };
const pause = Number(process.env.DEMO_PAUSE ?? 3500);
const csv = await readFile("examples/observations.csv");
// One edited reading stands in for a copy changed after the offer was made.
const changed = Buffer.from(
  csv.toString().replace("North,19,70", "North,18,70"),
);
assert.notDeepEqual(changed, csv);

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const started = Date.now();
try {
  await rm(tmp, { recursive: true, force: true });
  await mkdir(tmp, { recursive: true });
  const context = await browser.newContext({
    viewport: size,
    recordVideo: { dir: tmp, size },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => page.getByRole("button", { name }).first().click();
  const input = page.locator("input[type=file]");
  const caption = async (text) => {
    await page.evaluate((text) => {
      let el = document.getElementById("demo-caption");
      if (!el) {
        el = document.createElement("div");
        el.id = "demo-caption";
        el.setAttribute("aria-hidden", "true");
        el.style.cssText =
          "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);" +
          "max-width:86%;padding:12px 20px;border-radius:10px;z-index:99999;" +
          "background:rgba(10,14,22,.88);color:#fff;font:500 19px/1.4 Inter," +
          "system-ui,sans-serif;text-align:center;pointer-events:none";
        document.body.append(el);
      }
      el.textContent = text;
    }, text);
    await page.waitForTimeout(pause);
  };
  const file = (name, buffer) => ({ name, mimeType: "text/csv", buffer });

  await page.goto(server.resolvedUrls.local[0]);
  await caption(
    "dmt demo · a fictional exchange with synthetic data. Everything runs locally.",
  );
  await caption("Seller: import the sample examples/observations.csv.");
  await input.setInputFiles(file("observations.csv", csv));
  await page.getByText("Quality score", { exact: true }).waitFor();
  await caption(
    "dmt computes a SHA-256 fingerprint and a structural score: 89/100 (one missing cell, one duplicate row).",
  );
  await click("Create offer");
  await page.getByLabel("Price").fill("25");
  await page.getByLabel("Seller contact").fill("seller@example.org");
  await page
    .getByLabel("Usage and delivery")
    .fill("Fictional demo terms. One research team, no redistribution.");
  await page.getByRole("checkbox").check();
  await caption(
    "Seller: create an offer with a price, contact and terms. Nothing is published to the network.",
  );
  await click("Save offer");
  await page.getByText("Export offer").waitFor();
  await caption(
    "Export the offer as JSON. It holds the fingerprint and statistics, never the file contents.",
  );
  const downloaded = page.waitForEvent("download");
  await click("Export offer");
  const offer = await readFile(await (await downloaded).path());
  assert(!offer.toString().includes("North,19,70"));
  await caption(
    "The current release does not transfer funds. Agree on payment and delivery directly.",
  );

  await click("Verify delivery");
  await caption("Buyer: open Verify delivery and load the seller's offer.");
  await input.first().setInputFiles({
    name: "offer.json",
    mimeType: "application/json",
    buffer: offer,
  });
  await page.getByText("Check file").waitFor();
  await caption("Check the delivered copy against the offer.");
  await input.last().setInputFiles(file("delivered.csv", csv));
  await page.getByText(/statistics match/).waitFor();
  await caption(
    "Match: the fingerprint and statistics agree, even though the file was renamed.",
  );
  await input.last().setInputFiles(file("delivered-edited.csv", changed));
  await page.getByText(/Mismatch/).waitFor();
  await caption(
    "Changed file: one edited reading (19 → 18) changes the fingerprint, so dmt reports a mismatch.",
  );
  await caption(
    "Planned, not shipped: network sales, payments and withdrawal. Mobile sessions are not shown here.",
  );
  await page.close();
  const video = await page.video().path();
  const seconds = (Date.now() - started) / 1000;
  assert(seconds < 180, `Demo took ${seconds}s; keep it under three minutes.`);
  await context.close();
  assert.deepEqual(errors, []);
  // Re-encode with ffmpeg when available to keep the committed file small.
  const small = `${tmp}/small.webm`;
  const ffmpeg = spawnSync(
    "ffmpeg",
    "-v error -y -i VIDEO -r 10 -c:v libvpx -crf 20 -b:v 400k -cpu-used 5 -an SMALL"
      .split(" ")
      .map((a) => ({ VIDEO: video, SMALL: small })[a] ?? a),
    { stdio: "inherit" },
  );
  await rename(ffmpeg.status === 0 ? small : video, out);
  console.log(
    `Import, offer, match and changed-file mismatch recorded to ${out} (${Math.round(seconds)} s).`,
  );
} finally {
  await rm(tmp, { recursive: true, force: true });
  await browser.close();
  await server.close();
}
