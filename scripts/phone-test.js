import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const url = process.argv[2];
const noteUrl = process.argv[3];
assert.equal(new URL(url).hostname, "127.0.0.1");
assert.equal(new URL(noteUrl).hostname, "127.0.0.1");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await phone.goto(url);
  await phone.locator("input[type=file]").setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: await (
      await import("node:fs/promises")
    ).readFile("icons/32x32.png"),
  });
  await phone.getByRole("button", { name: "Send file to desktop" }).click();
  await phone.getByText(/Approve and save/).waitFor();
  await phone.goto(url);
  await phone
    .locator("textarea")
    .fill("Second item must wait for desktop approval");
  await phone.getByRole("button", { name: "Send message" }).click();
  await phone.getByText(/Desktop approval pending/).waitFor();

  await phone.goto(noteUrl);
  await phone.getByText("x".repeat(800), { exact: true }).waitFor();
  await phone.getByText("$9999999.99 USD", { exact: true }).waitFor();
  for (const width of [320, 390, 768]) {
    for (const height of [844, 320]) {
      await phone.setViewportSize({ width, height });
      const fits = await phone.evaluate(() => {
        const buttons = [...document.querySelectorAll("form button")];
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          buttons.length === 2 &&
          buttons.every((button) => {
            const r = button.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth && r.height > 0;
          })
        );
      });
      assert(fits, `Offer layout at ${width} × ${height}`);
    }
  }
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.locator("textarea").fill("Café 👩‍🔬\nनमस्ते\r\n東京\rFin");
  await phone.getByRole("button", { name: "Send message" }).click();
  await phone.getByText(/Approve and save/).waitFor();
  await phone.goto(noteUrl);
  await phone.locator("textarea").fill("Must not overwrite the pending note");
  await phone.getByRole("button", { name: "Send message" }).click();
  await phone.getByText(/Desktop approval pending/).waitFor();
} finally {
  await browser.close();
}
