import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { metrics } from "../src/profile.js";
import { createHash } from "node:crypto";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 910 },
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mkdir("docs/images", { recursive: true });
  const shot = (name) =>
    page.screenshot({ path: `docs/images/${name}.png`, fullPage: true });
  const click = (name) => page.getByRole("button", { name }).first().click();
  await page.goto(server.resolvedUrls.local[0]);
  const samples = [
    "Coastal temperatures",
    "Harbor traffic",
    "Wind observations",
    "Tidal stations",
  ].map((title, k) => {
    const rows = ["station,date,hour,reading,unit,region"];
    for (let i = 0; i < [12840, 7360, 4120, 840][k]; i++) {
      rows.push(
        i % [37, 4, 85, 8][k] === 1
          ? rows.at(-1)
          : [
              i,
              "2026-02-01",
              i % 24,
              i % [8, 2, 24, 6][k] ? i % 31 : "",
              "C",
              i % 23 ? "North" : undefined,
            ]
              .slice(0, i % 23 ? 6 : 5)
              .join(","),
      );
    }
    return {
      name: `${title}.csv`,
      mimeType: "text/csv",
      buffer: Buffer.from(rows.join("\n")),
    };
  });
  samples[3] = {
    name: "Field notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Harbor visit\\nCalm water."),
  };
  const input = page.locator("input[type=file]");
  // One unreadable file does not discard the rest of a batch.
  const bad = {
    name: "broken.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a,a\n1,2"),
  };
  const status = (text) =>
    page.getByRole("status").filter({ hasText: text }).waitFor();
  await input.setInputFiles([bad]);
  await status("broken.csv: Columns 1 and 2");
  await page.getByText("Your library starts here").waitFor();
  await input.setInputFiles([bad, ...samples]);
  await status("1 of 5 files were not imported.");
  assert.equal(await page.locator(".list button").count(), samples.length);
  await click("Offers");
  await click("Library");
  await click("Create offer");
  await page.getByLabel("Price").fill("240");
  await page.getByLabel("Seller contact").fill("research@example.org");
  await page
    .getByLabel("Usage and delivery")
    .fill(
      "One research team, non-exclusive use for 12 months. No redistribution. Delivery by encrypted transfer after agreement.",
    );
  await page.getByRole("checkbox").check();
  await click("Save offer");
  await page.getByText("Export offer").waitFor();
  await shot("offers");
  // Removing one of two identical offers needs confirmation.
  const listings = () =>
    page.evaluate(() => JSON.parse(localStorage["dmt.workspace.v1"]).offers);
  const [original] = await listings();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage["dmt.workspace.v1"]);
    saved.offers.push({ ...saved.offers[0] });
    localStorage["dmt.workspace.v1"] = JSON.stringify(saved);
  });
  await page.reload();
  await click("Offers");
  await click("Remove…");
  await page.getByRole("dialog").getByText(original.title).waitFor();
  assert.equal(
    await page.evaluate(() => document.activeElement.textContent),
    "Keep offer",
  );
  await click("Keep offer");
  await click("Remove…");
  await page.keyboard.press("Escape");
  assert.deepEqual(await listings(), [original, original]);
  await click("Remove…");
  await click("Remove offer");
  await page.reload();
  assert.deepEqual(await listings(), [original]);
  await click("Offers");
  const downloaded = page.waitForEvent("download");
  await click("Export offer");
  const data = await readFile(await (await downloaded).path());
  assert(!data.toString().includes("station,date"));
  await click("Verify delivery");
  await input.first().setInputFiles({
    name: "offer.json",
    mimeType: "application/json",
    buffer: data,
  });
  await page.getByText("Check file").waitFor();
  await input.last().setInputFiles(samples[1]);
  await page.getByText(/Mismatch/).waitFor();
  await input.last().setInputFiles(samples[0]);
  await page.getByText(/statistics match/).waitFor();
  await page.reload();
  await page.getByRole("button", { name: "Create offer" }).waitFor();
  await page.mouse.move(0, 0);
  await shot("library");
  await click("Storage");
  await page.getByText(/4 profiles · 1 offer/).waitFor();
  const backupDownload = page.waitForEvent("download");
  await click("Export backup");
  const backup = await readFile(await (await backupDownload).path());
  const stored = JSON.parse(backup);
  assert.equal(stored.files.length, 4);
  assert.deepEqual(stored.offers, [original]);
  assert(!backup.toString().includes("station,date"));
  const beforeCleanup = await page.evaluate(
    () => localStorage["dmt.workspace.v1"],
  );
  await click("Clear workspace");
  await page.getByRole("dialog").getByText("Cancel").click();
  assert.equal(
    await page.evaluate(() => localStorage["dmt.workspace.v1"]),
    beforeCleanup,
  );
  await click("Remove unlisted profiles");
  await click("Confirm change");
  await page.getByText("1 profile · 1 offer", { exact: true }).waitFor();
  const restore = (buffer) =>
    input.setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer,
    });
  await restore(Buffer.from("{"));
  await status("Invalid DMT workspace");
  assert.deepEqual(await listings(), [original]);
  await restore(backup);
  await page
    .getByRole("dialog")
    .getByText(/After: 4 profiles/)
    .waitFor();
  await click("Confirm change");
  await status("Workspace restored");
  await page.reload();
  assert.equal(await page.locator(".list button").count(), 4);
  await click("Storage");
  const many = Array.from({ length: 105 }, (_, i) => ({
    ...stored.files[0],
    name: `Record ${i}.csv`,
    hash: i.toString(16).padStart(64, "0"),
  }));
  await restore(Buffer.from(JSON.stringify({ files: many, offers: [] })));
  await click("Confirm change");
  await status("Workspace restored");
  await click("Library");
  assert.equal(await page.locator(".list button").count(), 100);
  await click("Show more profiles");
  assert.equal(await page.locator(".list button").count(), 105);
  await click("Storage");
  await restore(backup);
  await click("Confirm change");
  await status("Workspace restored");
  await click("Library");
  // Clearing a search from the empty result restores every entry and focus.
  const rows = page.locator(".list button.grid");
  const names = () => rows.locator("strong").allInnerTexts();
  const order = await names();
  const chosen = await page.locator(".list .chosen strong").innerText();
  const search = page.getByLabel("Search datasets");
  await search.fill("absent diary entry");
  await page.getByText("No matching datasets.").waitFor();
  await search.blur();
  await click("Clear search");
  assert.equal(await search.inputValue(), "");
  assert(await search.evaluate((e) => e === document.activeElement));
  assert.deepEqual(await names(), order);
  assert.equal(await page.locator(".list .chosen strong").innerText(), chosen);
  await click("Offers");
  await click("Library");
  assert.deepEqual(await names(), order);
  assert.equal(await page.locator(".list .chosen strong").innerText(), chosen);

  // Each metric bar is named by its metric and exposes the displayed percent.
  const checkMeters = async (file) => {
    await page.getByRole("button", { name: file }).click();
    await page.getByRole("heading", { name: file }).waitFor();
    for (const metric of metrics) {
      const bar = page.getByRole("progressbar", { name: metric, exact: true });
      const shown = await page
        .locator(".metric", { has: bar })
        .locator("strong")
        .textContent();
      assert.equal(`${await bar.evaluate((e) => e.value)}%`, shown);
    }
  };
  await checkMeters("Harbor traffic.csv");
  await checkMeters("Wind observations.csv");
  await input.setInputFiles({
    name: "Voice note.m4a",
    mimeType: "audio/mp4",
    buffer: Buffer.from("sample"),
  });
  await page.getByText(/Review content/).waitFor();
  await click("Create offer");
  assert.equal(await page.getByRole("checkbox").isChecked(), false);
  await click("Cancel");
  assert.equal(await page.locator(".unscored").count(), 0);
  await input.setInputFiles({
    name: "Large table.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a,b\n" + "1,2\n".repeat(2400000)),
  });
  await page.getByText(/over the 8 MiB scoring limit/).waitFor();
  assert.equal(await page.locator(".ring").count(), 0);
  await click("Remove selected profile");
  await input.setInputFiles("src-tauri/icons/32x32.png");
  await page.getByText(/32 × 32 pixels/).waitFor();
  assert.equal(await page.getByRole("progressbar").count(), 0);
  await click("Create offer");
  await page.getByLabel("Price").fill("2.50");
  await page.getByLabel("Seller contact").fill("photos@example.org");
  await page.getByLabel("Usage and delivery").fill("Synthetic test fixture");
  await page.getByRole("checkbox").check();
  await click("Save offer");
  const photoDownload = page.waitForEvent("download");
  await click("Export offer");
  const imageOffer = await readFile(await (await photoDownload).path());
  assert.equal(JSON.parse(imageOffer).score, null);
  await click("Verify delivery");
  await input.first().setInputFiles({
    name: "photo.json",
    mimeType: "application/json",
    buffer: imageOffer,
  });
  await page.getByRole("heading", { name: "32x32" }).waitFor();
  await input.last().setInputFiles("src-tauri/icons/32x32.png");
  await page.getByText(/statistics match/).waitFor();
  // An intentionally invalid container keeps this independent of installed codecs.
  const clip = {
    name: "Broken clip.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("not a media container"),
  };
  await click("Library");
  await input.setInputFiles(clip);
  await page.getByRole("heading", { name: clip.name }).waitFor();
  await page.getByText(/Duration unavailable/).waitFor();
  await page
    .getByText(createHash("sha256").update(clip.buffer).digest("hex"))
    .waitFor();
  await click("Create offer");
  await page.getByLabel("Price").fill("1");
  await page.getByLabel("Seller contact").fill("clips@example.org");
  await page.getByLabel("Usage and delivery").fill("Synthetic test fixture");
  await page.getByRole("checkbox").check();
  await click("Save offer");
  const clipDownload = page.waitForEvent("download");
  await click("Export offer");
  const clipOffer = await readFile(await (await clipDownload).path());
  await click("Verify delivery");
  await input.first().setInputFiles({
    name: "clip.json",
    mimeType: "application/json",
    buffer: clipOffer,
  });
  await page.getByRole("heading", { name: "Broken clip" }).waitFor();
  await input.last().setInputFiles(clip);
  await page.getByText(/statistics match/).waitFor();
  // A webview that never reports metadata falls back after the timeout without
  // replacing a profile selected while the inspection was pending.
  await click("Library");
  await page.evaluate(() => {
    const src = Object.getOwnPropertyDescriptor(
      HTMLMediaElement.prototype,
      "src",
    );
    window.__restoreSrc = () =>
      Object.defineProperty(HTMLMediaElement.prototype, "src", src);
    Object.defineProperty(HTMLMediaElement.prototype, "src", {
      configurable: true,
      set() {},
    });
  });
  await input.setInputFiles({
    name: "Stalled clip.webm",
    mimeType: "video/webm",
    buffer: Buffer.from("stalled metadata"),
  });
  await click(/Voice note\.m4a/);
  const stalled = page.getByRole("button", { name: /Stalled clip\.webm/ });
  await stalled.waitFor();
  await page.evaluate(() => window.__restoreSrc());
  await page.getByRole("heading", { name: "Voice note.m4a" }).waitFor();
  await stalled.click();
  await page.getByText(/Duration unavailable/).waitFor();
  await click("Remove selected profile");
  await stalled.waitFor({ state: "detached" });

  // Exercise desktop approval UI with an in-memory stand-in for the native dialog.
  await page.evaluate(() => {
    window.isTauri = true;
    let waiting = true;
    window.__TAURI_INTERNALS__ = {
      invoke: async (cmd, args) => {
        if (cmd === "review") {
          window.modelInput = args.profile;
          return "Check the units.";
        }
        if (cmd === "ai_clients") return ["OpenCode Desktop", "Claude Code"];
        if (cmd === "ai_models") return ["clowd"];
        if (cmd === "ai_advice") {
          window.sentStats = args.stats;
          return "Review the sample size.";
        }
        if (cmd === "interfaces") return ["192.168.1.10", "100.101.1.2"];
        if (cmd === "share") return `http://${args.ip}:1234/example`;
        if (cmd === "pending") return waiting ? ["message.txt", 5] : null;
        if (cmd === "decide") {
          waiting = false;
          return new TextEncoder().encode("hello").buffer;
        }
        if (cmd !== "stop") throw Error(cmd);
      },
    };
  });
  // The preview shows exactly what the review command sends.
  await click("Library");
  for (const name of [/Coastal temperatures/, /32x32/]) {
    await page.locator(".list").getByRole("button", { name }).click();
    await page.getByText("What Mullama review reads").click();
    const shown = await page.locator(".model-input code").innerText();
    await click("Mullama review");
    await page.getByText("Check the units.").waitFor();
    assert.equal(await page.evaluate(() => window.modelInput), shown);
    assert(!/name|hash|png|csv/i.test(shown));
    await page.getByText("What Mullama review reads").click();
  }
  await click("Settings");
  await page.getByText("Detected: OpenCode Desktop").waitFor();
  assert.equal(
    await page.locator("#ai-claude").textContent(),
    "Detected: Claude Code",
  );
  assert.equal(await page.locator("#ai-chatgpt").textContent(), "Not detected");
  const config = JSON.parse(
    await page.locator("#ai-opencode-config").textContent(),
  );
  assert.deepEqual(config.mcp.servers["ipto-dmt"].command.slice(1), [
    "mcp",
    "--file",
    "/path/to/observations.csv",
  ]);
  const preview = await page.locator("#ai-prompt").inputValue();
  assert(preview.endsWith(await page.evaluate(() => window.modelInput)));
  assert(!/hash|png|csv/i.test(preview));
  await page.locator("#ai-runtime").selectOption("clowd");
  assert.equal(await page.locator("#ai-port").inputValue(), "11435");
  await page.locator("#ai-token").fill("sample-session-only");
  await click("Check connection");
  await page.getByText(/Connected · 1 model/).waitFor();
  assert(
    !(await page.evaluate(() =>
      JSON.stringify(localStorage).includes("sample-session-only"),
    )),
  );
  await click("Library");
  await click("Clowd review");
  await page.getByText(/Review the sample size/).waitFor();
  assert.deepEqual(
    await page.evaluate(() => window.sentStats),
    JSON.parse(await page.locator(".model-input code").textContent()),
  );
  await click("Mobile");
  await click("Find network addresses");
  const address = page.getByLabel("Desktop address");
  assert.deepEqual(
    (await address.locator("option").allTextContents()).map((s) => s.trim()),
    [
      "Choose an address",
      "192.168.1.10 · private range, usually a local network",
      "100.101.1.2 · shared range, may be Tailscale",
    ],
  );
  const begin = page.getByRole("button", { name: "Start session" });
  assert(await begin.isDisabled());
  await address.selectOption("100.101.1.2");
  await click("Start session");
  await page.getByText("http://100.101.1.2:1234/example").waitFor();
  await click("Approve & save");
  await page.getByText("Assessment saved to the library.").waitFor();
  await click("Stop session");
  await click("Library");
  await page.getByRole("heading", { name: "message.txt" }).waitFor();
  // Unreadable storage opens recovery and is only cleared after confirmation.
  const saved = () => page.evaluate(() => localStorage["dmt.workspace.v1"]);
  for (const raw of ["{broken", '{"version":2,"files":[],"offers":[]}']) {
    await page.evaluate((v) => (localStorage["dmt.workspace.v1"] = v), raw);
    await page.reload();
    await page.getByRole("heading", { name: /could not be opened/ }).waitFor();
    const recovery = page.waitForEvent("download");
    await click("Export recovery copy");
    assert.equal(await readFile(await (await recovery).path(), "utf8"), raw);
    await click("Reset workspace");
    await click("Keep my data");
    await page.reload();
    await page.getByRole("heading", { name: /could not be opened/ }).waitFor();
    assert.equal(await saved(), raw);
  }
  await click("Reset workspace");
  await click("Clear and start again");
  await page.getByText("Your library starts here").waitFor();
  assert.equal(await saved(), undefined);
  // Long names sharing a 40-character prefix stay distinguishable at 940 px.
  await page.setViewportSize({ width: 940, height: 910 });
  const prefix = "Synthetic harbor sensor export for pier ";
  const longNames = ["north basin.txt", "south basin.txt"].map(
    (s) => prefix + s,
  );
  await input.setInputFiles(
    longNames.map((name) => ({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(name),
    })),
  );
  const clipped = (el) => el.scrollWidth > el.clientWidth;
  for (const name of longNames) {
    const row = page.locator(".list button.grid", {
      has: page.locator(`.filename[title="${name}"]`),
    });
    const label = row.locator(".filename");
    assert.equal(await label.textContent(), name);
    assert(await label.evaluate(clipped));
    await row.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert(!(await label.evaluate(clipped)));
    await page.keyboard.press("Enter");
    const hero = page.locator(".summary .filename");
    assert.equal(await hero.getAttribute("title"), name);
    await row.evaluate((el) => el.blur());
    await page.mouse.move(0, 0);
    assert(await label.evaluate(clipped));
    await label.hover();
    assert(!(await label.evaluate(clipped)));
    await hero.focus();
    assert(!(await hero.evaluate(clipped)));
    await page.mouse.move(0, 0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(
    (await readFile("src-tauri/mobile.html", "utf8")).replace(
      "<article>\n<!--OFFER-->\n</article>",
      "",
    ),
  );
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await shot("mobile");
  // Simulate the desktop bridge separately from the browser-only screenshots.
  const desktop = await browser.newPage({
    viewport: { width: 940, height: 700 },
  });
  desktop.setDefaultTimeout(5000);
  desktop.on("pageerror", (e) => errors.push(e.message));
  await desktop.addInitScript(() => {
    window.isTauri = true;
    window.commands = [];
    let maximized = false;
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" } },
      async invoke(command) {
        if (command === "workspace_read") return { raw: null, revision: null };
        if (command === "plugin:window|is_maximized") return maximized;
        window.commands.push(command);
        if (command === "plugin:window|toggle_maximize") {
          maximized = !maximized;
          window.dispatchEvent(new Event("resize"));
        }
      },
    };
  });
  await desktop.goto(server.resolvedUrls.local[0]);
  for (const recovery of [false, true]) {
    if (recovery) {
      await desktop.evaluate(() =>
        localStorage.setItem("dmt.workspace.v1", "{"),
      );
      await desktop.reload();
      await desktop.locator("main.recovery").waitFor();
    }
    await desktop.locator('header[data-tauri-drag-region="deep"]').waitFor();
    for (const name of ["Minimize", "Maximize", "Restore", "Close window"]) {
      await desktop.getByRole("button", { name, exact: true }).click();
    }
    assert.deepEqual(await desktop.evaluate(() => window.commands), [
      "plugin:window|minimize",
      "plugin:window|toggle_maximize",
      "plugin:window|toggle_maximize",
      "plugin:window|close",
    ]);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Import, offer, export, mismatch, verification, undecodable media, persistence and mobile layout passed.",
  );
} finally {
  await browser.close();
  await server.close();
}
