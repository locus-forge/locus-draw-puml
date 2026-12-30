import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const { examples } = JSON.parse(readFileSync("docs/catalog/catalog.json", "utf8"));
const text = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

test("the single-file catalog works without the checkout or network", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "puml-offline-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "examples.html");
  copyFileSync("docs/catalog/index.html", file);
  const url = pathToFileURL(file).href;

  const executablePath = process.env.CHROMIUM_PATH || chromium.executablePath();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH || existsSync(executablePath)
    ? { executablePath } : { channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, acceptDownloads: true });
  const errors = [];
  page.setDefaultTimeout(5_000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
  });
  // Intercept the clipboard boundary to leave the operator's clipboard alone.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value) => { window.copied = value; } },
    });
  });
  await page.goto(url);
  const nav = page.locator("#links");
  const source = page.locator("#source");
  const query = page.getByRole("searchbox");
  const noOverflow = async () => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  assert.equal(await nav.locator("a").count(), examples.length);
  for (const example of examples) {
    await nav.locator(`a[href="#${example.slug}"]`).click();
    await page.getByRole("heading", { name: example.name, exact: true }).waitFor();
    await page.locator("#image").evaluate((img) => img.decode());
    assert.equal(await source.textContent(), text(example.sourcePath));
    assert.equal(await page.locator("#image").getAttribute("src"),
      "data:image/png;base64," + readFileSync(example.pngPath).toString("base64"));
    await noOverflow();
  }

  for (const [parent, detail] of [["c4-context", "c4-dynamic"], ["c4-component", "c4-code"]]) {
    await nav.locator(`a[href="#${parent}"]`).click();
    await page.locator(`#related a[href="#${detail}"]`).click();
    assert.equal(await source.textContent(), text(examples.find(({ slug }) => slug === detail).sourcePath));
    await page.locator(`#related a[href="#${parent}"]`).click();
    assert(page.url().endsWith("#" + parent));
  }

  await page.keyboard.press("/");
  assert(await query.evaluate((input) => document.activeElement === input));
  await query.fill("reservation");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#name").textContent(), "Sequence");
  const sequence = examples.find((example) => example.slug === "sequence");
  const raw = text(sequence.sourcePath);
  await page.getByRole("button", { name: "Copy source" }).click();
  assert.equal(await page.evaluate(() => window.copied), raw);
  await page.getByRole("button", { name: "Copy Markdown" }).click();
  assert.equal(await page.evaluate(() => window.copied), "```plantuml\n" + raw + "```\n");
  for (const [id, filename, original] of [
    ["download", "sequence.puml", Buffer.from(raw)],
    ["png", "sequence.png", readFileSync(sequence.pngPath)],
  ]) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#" + id).click()]);
    assert.equal(download.suggestedFilename(), filename);
    assert(readFileSync(await download.path()).equals(original));
  }
  await page.getByText("Walk through the source").click();
  await page.getByRole("button", { name: "Show source lines 4–6" }).click();
  assert.equal(await source.locator(".highlight").count(), 3);
  await page.locator("#minimal summary").click();
  await page.locator("#copy-starter").click();
  assert.equal(await page.evaluate(() => window.copied), await page.locator("#starter").textContent());

  await page.locator("#related a").first().click();
  await page.getByRole("heading", { name: "Data flow", exact: true }).waitFor();
  assert.equal(await query.inputValue(), "");
  await page.locator("#family").selectOption("Work and time");
  await page.locator("#directive").selectOption("@startgantt");
  assert.deepEqual(await nav.locator("a:visible").allTextContents(), ["Timeline", "Gantt chart"]);
  await query.fill("no-such-example");
  assert(await page.locator("#empty").isVisible());
  await page.getByRole("button", { name: "Reset" }).click();
  assert.equal(await nav.locator("a:visible").count(), examples.length);

  await page.setViewportSize({ width: 960, height: 720 });
  const zoom = await page.addStyleTag({ content: "html { zoom: 200%; }" });
  await page.locator("#directory:not([open])").waitFor();
  await noOverflow();
  await query.fill("sequence");
  assert.equal(await page.locator("#name").textContent(), "Sequence");
  assert(page.url().endsWith("#sequence"));
  await page.getByRole("button", { name: "Reset" }).click();
  await zoom.evaluate((style) => style.remove());
  await page.locator("#directory[open]").waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(url + "#roadmap-tree");
  await page.getByRole("heading", { name: "Roadmap tree", exact: true }).waitFor();
  await noOverflow();
  await page.locator("#zoom").click();
  await page.locator("#large").evaluate((img) => img.decode());
  await noOverflow();
  await page.keyboard.press("Escape");
  assert(!await page.locator("#viewer").isVisible());
  await page.locator("#directory summary").press("Enter");
  await nav.locator('a[href="#uml-class"]').press("Enter");
  await page.getByRole("heading", { name: "UML class", exact: true }).waitFor();
  assert(!await nav.isVisible());
  await query.fill("patchwork");
  assert.equal(await page.locator("#name").textContent(), "Treemap");
  assert(page.url().endsWith("#treemap"));
  await noOverflow();

  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("Blocked")); });
  await page.locator("#copy").click();
  const selected = await page.locator("#manual-text").evaluate((field) =>
    field.value.slice(field.selectionStart, field.selectionEnd));
  assert.equal(selected, await source.textContent());
  await page.keyboard.press("Escape");
  await page.locator("#help").click();
  assert((await page.locator("#command").textContent()).endsWith("treemap.puml"));
  await page.keyboard.press("Escape");
  await noOverflow();
  assert.deepEqual(errors, []);
});
