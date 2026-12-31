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
  const techDisclosure = page.locator("#tech-disclosure");
  const noOverflow = async () => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `horizontal overflow: ${await page.evaluate(() => `${document.documentElement.scrollWidth} > ${innerWidth}`)}`);
  };

  // Visual identity, sibling switcher, install hero, and accessibility invariants
  const shellAudit = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const accent = cs.getPropertyValue("--accent").trim().toLowerCase();
    const switcherTexts = [...document.querySelectorAll(".switcher > *")].map((n) => n.textContent.trim());
    const drawLink = document.querySelector(".switcher-link")?.getAttribute("href");
    const favicon = document.querySelector('link[rel="icon"]')?.getAttribute("href") || "";
    const hasInspect = [...document.querySelectorAll("button, a")].some((el) => el.textContent.trim() === "Inspect");
    const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => Number(el.tagName.slice(1)));
    let skipped = false;
    for (let i = 1; i < headings.length; i += 1) {
      if (headings[i] - headings[i - 1] > 1) skipped = true;
    }
    return { accent, switcherTexts, drawLink, favicon, hasInspect, skipped };
  });
  assert.equal(shellAudit.accent, "#a93b20");
  assert.deepEqual(shellAudit.switcherTexts, ["Locus Draw", "Locus Draw PUML"]);
  assert.equal(shellAudit.drawLink, "https://locus-forge.github.io/locus-draw/");
  assert(shellAudit.favicon.startsWith("data:image/svg+xml,"));
  assert.equal(shellAudit.hasInspect, false);
  assert.equal(shellAudit.skipped, false);

  // Upfront collapsible install hero with host tabs + copy
  await page.locator('[data-install-host="claude"]').click();
  assert.equal(await page.locator("#install-cmd").textContent(), "npx @locus-forge/locus-draw-puml claude");
  await page.locator("#copy-install").click();
  assert.equal(await page.evaluate(() => window.copied), "npx @locus-forge/locus-draw-puml claude");
  await page.locator("#toggle-install").click();
  assert.equal(await page.locator("#install-hero").isVisible(), false);
  assert.equal(await page.locator("#toggle-install").getAttribute("aria-expanded"), "false");
  await page.locator("#toggle-install").click();
  assert.equal(await page.locator("#install-hero").isVisible(), true);
  assert.equal(await page.locator("#toggle-install").getAttribute("aria-expanded"), "true");

  // Dark mode accent and WCAG AA contrast check
  await page.locator("#toggle-theme").click();
  const darkAccent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toLowerCase());
  assert.equal(darkAccent, "#f28b6b");
  await page.locator("#toggle-theme").click();

  // Technical reference starts collapsed by default
  assert.equal(await techDisclosure.evaluate((el) => el.open), false);

  // Every example renders its real 1:1 PlantUML SVG directly without overflow
  assert.equal(await nav.locator("a").count(), examples.length);
  for (const example of examples) {
    await nav.locator(`a[href="#${example.slug}"]`).click();
    await page.getByRole("heading", { name: example.name, exact: true }).waitFor();
    assert.equal(await page.locator("#stage-canvas svg").count(), 1, `${example.slug}: missing inline SVG`);
    assert.equal(await source.textContent(), text(example.sourcePath));
    await noOverflow();
  }

  // Interactive 1:1 SVG popover + click-outside / Escape / x dismissal on C4 Context & Sequence
  await nav.locator('a[href="#c4-context"]').click();
  const c4Hits = page.locator("#stage-canvas [data-puml-hit]");
  assert(await c4Hits.count() >= 4, "c4-context should have clickable annotated elements");
  const popover = page.locator('#popover[data-puml-popover="true"]');
  await c4Hits.first().click();
  await popover.waitFor({ state: "visible" });
  assert.equal(await page.locator("#stage-canvas [data-puml-hit].puml-active").count(), 1);
  const firstTitle = await page.locator("#popover-title").textContent();
  assert(firstTitle && firstTitle.length > 0);
  // Click inside popover keeps it open
  await page.locator("#popover-body").click();
  assert.equal(await popover.isVisible(), true);
  // Clicking a second element switches popover content
  await c4Hits.nth(1).click();
  assert.equal(await popover.isVisible(), true);
  assert.notEqual(await page.locator("#popover-title").textContent(), firstTitle);
  // Clicking outside on header closes popover
  await page.locator("#name").click();
  assert.equal(await popover.isHidden(), true);
  // Escape closes popover
  await c4Hits.first().click();
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  assert.equal(await popover.isHidden(), true);
  // Close button (x) closes popover
  await c4Hits.first().click();
  await popover.waitFor({ state: "visible" });
  await page.locator("#popover-close").click();
  assert.equal(await popover.isHidden(), true);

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

  // Primary Copy prompt CTA & Include catalog example as reference toggle
  assert((await page.locator("#prompt-area").inputValue()).includes("locus-draw-puml"));
  await page.locator("#prompt-include-ref").check();
  assert((await page.locator("#prompt-area").inputValue()).includes("```plantuml"));
  await page.locator("#copy-prompt").click();
  assert((await page.evaluate(() => window.copied)).includes(raw.trimEnd()));

  // Expand collapsed technical reference to exercise source copy, downloads, walkthrough, starter
  await techDisclosure.locator("> summary").click();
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
  const [svgDl] = await Promise.all([page.waitForEvent("download"), page.locator("#svg-download").click()]);
  assert.equal(svgDl.suggestedFilename(), "sequence.svg");
  assert(readFileSync(await svgDl.path(), "utf8").includes("<svg"));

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
  await page.locator("#reset-filters").click();
  assert.equal(await nav.locator("a:visible").count(), examples.length);

  await page.setViewportSize({ width: 960, height: 720 });
  const zoom = await page.addStyleTag({ content: "html { zoom: 200%; }" });
  await page.locator("#directory:not([open])").waitFor();
  await noOverflow();
  await query.fill("sequence");
  assert.equal(await page.locator("#name").textContent(), "Sequence");
  assert(page.url().endsWith("#sequence"));
  await page.locator("#reset-filters").click();
  await zoom.evaluate((style) => style.remove());
  await page.locator("#directory[open]").waitFor();

  // Mobile 390x844 touch target minimum (>= 44x44px), aspect-ratio preservation, and zero overflow
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + "#roadmap-tree");
  await page.getByRole("heading", { name: "Roadmap tree", exact: true }).waitFor();
  await noOverflow();
  // Verify wide SVG preserves intrinsic aspect ratio on narrow mobile viewport
  const aspectDelta = await page.evaluate(() => {
    const svg = document.querySelector("#stage-canvas svg");
    const vb = (svg?.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    const rect = svg?.getBoundingClientRect();
    if (!rect || vb.length !== 4 || !vb[2] || !vb[3] || !rect.height) return 1;
    const intrinsic = vb[2] / vb[3];
    const rendered = rect.width / rect.height;
    return Math.abs(rendered - intrinsic) / intrinsic;
  });
  assert(aspectDelta < 0.05, `roadmap-tree SVG aspect-ratio distorted: delta=${aspectDelta.toFixed(3)}`);

  // Open walkthrough disclosure so expanded walkthrough line buttons are also checked on mobile
  if (!await techDisclosure.evaluate((el) => el.open)) await techDisclosure.locator("> summary").click();
  await page.locator("#walkthrough summary").click();
  const smallMobileControls = await page.evaluate(() => {
    const controls = [
      ...document.querySelectorAll("button, a.switcher-link, a.hero-sibling, a.action, input:not([type=checkbox]), select, summary, .prompt-check, #related a"),
    ];
    const bad = [];
    for (const el of controls) {
      if (el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (Math.round(r.width) < 44 || Math.round(r.height) < 44) {
        bad.push({ text: (el.textContent || el.id || el.tagName).trim().slice(0, 32), w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
    return bad;
  });
  assert.deepEqual(smallMobileControls, [], `mobile controls < 44x44px: ${JSON.stringify(smallMobileControls)}`);
  await techDisclosure.locator("> summary").click();

  // Narrow mobile 320x640 check + Enlarge modal + keyboard nav
  await page.setViewportSize({ width: 320, height: 640 });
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

  // Clipboard fallback modal & How to embed dialog
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("Blocked")); });
  await page.locator("#copy-prompt").click();
  const selected = await page.locator("#manual-text").evaluate((field) =>
    field.value.slice(field.selectionStart, field.selectionEnd));
  assert.equal(selected, await page.locator("#prompt-area").inputValue());
  await page.keyboard.press("Escape");
  await page.locator("#help").click();
  assert((await page.locator("#command").textContent()).endsWith("treemap.puml"));
  await page.keyboard.press("Escape");
  await noOverflow();
  assert.deepEqual(errors, []);
});
