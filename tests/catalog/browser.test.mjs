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

  // Copy results belong to one visit to the selected install command.
  const installs = await page.evaluate(async () => {
    const tab = host => document.querySelector('[data-install-host="' + host + '"]');
    const byId = id => document.getElementById(id);
    const previous = navigator.clipboard.writeText;
    const pending = [];
    navigator.clipboard.writeText = text => new Promise((resolve, reject) => pending.push({text, resolve, reject}));
    const result = async (outcome, changes, switchDiagram = false) => {
      tab("claude").click();
      byId("copy-install").click();
      const request = pending.shift();
      for (const host of changes) tab(host).click();
      if (switchDiagram) {
        const target = location.hash === "#uml-class" ? "#c4-context" : "#uml-class";
        await new Promise((done) => {
          window.addEventListener("hashchange", done, { once: true });
          document.querySelector('#links a[href="' + target + '"]').click();
        });
      }
      if (outcome === "reject") request.reject(new Error("Blocked clipboard"));
      else request.resolve();
      await Promise.resolve();
      await Promise.resolve();
      const manual = byId("manual");
      const field = byId("manual-text");
      const state = {
        selected: byId("install-cmd").textContent,
        requested: request.text,
        diagram: byId("name").textContent,
        manual: manual.open ? field.value : null,
        fullySelected: manual.open && field.selectionStart === 0 && field.selectionEnd === field.value.length,
        notice: byId("notice").textContent,
      };
      if (manual.open) manual.close();
      return state;
    };
    try {
      const different = await result("reject", ["npm"]);
      const returned = await result("reject", ["codex", "claude"]);
      const staleSuccess = await result("resolve", ["codex"]);
      const same = await result("reject", ["claude"]);
      const current = await result("resolve", []);
      const acrossDiagram = await result("resolve", [], true);
      // Switching install host must not discard an in-flight Copy prompt.
      byId("copy-prompt").click();
      const promptReq = pending.shift();
      tab("npm").click();
      promptReq.resolve();
      await Promise.resolve();
      await Promise.resolve();
      const promptAcrossHost = byId("notice").textContent;
      return { different, returned, staleSuccess, same, current, acrossDiagram, promptAcrossHost };
    } finally {
      navigator.clipboard.writeText = previous;
    }
  });
  assert.notEqual(installs.different.requested, installs.different.selected);
  assert.equal(installs.different.manual, null, "an old command must not be offered under the new host");
  assert.equal(installs.returned.manual, null, "returning to a host is a new visit");
  assert.equal(installs.staleSuccess.notice, "");
  assert.equal(installs.same.manual, installs.same.selected);
  assert.equal(installs.same.fullySelected, true);
  assert.equal(installs.current.notice, "Install command copied");
  assert.equal(installs.acrossDiagram.diagram, "UML class");
  assert.equal(installs.acrossDiagram.notice, "Install command copied");
  assert.equal(installs.promptAcrossHost, "Agent prompt copied");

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

  // Jump to source / annotation matching: declarations, relations, simple labels, and fail-safe ambiguity
  const inspectSourceJump = async (slug, selector, method = "click") => {
    await nav.locator(`a[href="#${slug}"]`).click();
    await page.waitForFunction((expected) => location.hash === "#" + expected, slug);
    const target = page.locator(`#stage-canvas ${selector}`).first();
    if (method === "enter") {
      await target.focus();
      await page.keyboard.press("Enter");
    } else {
      await target.click();
    }
    await popover.waitFor({ state: "visible" });
    const lines = (await page.locator("#popover-lines").textContent()).trim();
    const body = (await page.locator("#popover-body").textContent()).trim();
    const jumpVisible = await page.locator("#popover-jump").isVisible();
    await page.locator("#popover-copy").click();
    const copied = await page.evaluate(() => window.copied);
    let highlighted = "";
    if (jumpVisible) {
      await page.locator("#popover-jump").click();
      highlighted = (await source.locator(".highlight").allTextContents()).join("\n");
    } else {
      await page.keyboard.press("Escape");
    }
    return { lines, body, jumpVisible, copied, highlighted };
  };

  // Counterexample 1: C4 context portal declaration (not title) + visitor control
  const c4Portal = await inspectSourceJump("c4-context", '[data-puml-hit][data-qualified-name="portal"]', "click");
  assert.equal(c4Portal.jumpVisible, true);
  assert(c4Portal.highlighted.includes('System(portal, "Permit Portal"'), c4Portal.highlighted);
  assert(!/^\s*title\b/m.test(c4Portal.highlighted));
  assert(c4Portal.body.includes("service responsible for issuing permits"), c4Portal.body);
  assert(c4Portal.copied.includes(`[${c4Portal.lines}]`), c4Portal.copied);
  const c4Visitor = await inspectSourceJump("c4-context", '[data-puml-hit][data-qualified-name="visitor"]', "enter");
  assert(c4Visitor.highlighted.includes('Person(visitor, "Visitor"'), c4Visitor.highlighted);

  // Counterexample 2: C4 dynamic participant declaration (not @startuml/title) + message control
  const dynPortal = await inspectSourceJump("c4-dynamic", '[data-puml-hit][data-qualified-name="portal"]', "click");
  assert.equal(dynPortal.jumpVisible, true);
  assert(dynPortal.highlighted.includes('participant "Permit Portal" as portal'), dynPortal.highlighted);
  assert(!/@startuml|^\s*title\b/m.test(dynPortal.highlighted));
  assert(dynPortal.body.includes("aliases from the context view"), dynPortal.body);
  assert(dynPortal.copied.includes(`[${dynPortal.lines}]`), dynPortal.copied);
  const dynMsg = await inspectSourceJump("c4-dynamic", 'g.message[data-puml-hit][id="msg1"]', "click");
  assert(dynMsg.highlighted.includes("visitor -> portal : Submit details"), dynMsg.highlighted);

  // Counterexample 3: UML class declaration (not preamble/hide circle) + relation control
  const umlOrder = await inspectSourceJump("uml-class", '[data-puml-hit][data-qualified-name="Order"]', "enter");
  assert.equal(umlOrder.jumpVisible, true);
  assert(umlOrder.highlighted.includes("class Order {"), umlOrder.highlighted);
  assert(!/@startuml|hide circle|^\s*title\b/m.test(umlOrder.highlighted));
  assert(umlOrder.body.includes("Give Order a private identifier"), umlOrder.body);
  assert(umlOrder.copied.includes(`[${umlOrder.lines}]`), umlOrder.copied);
  const umlExtends = await inspectSourceJump("uml-class", 'g.link[data-puml-hit][id="lnk8"]', "click");
  assert(umlExtends.highlighted.includes("Order <|-- ExpressOrder : extends"), umlExtends.highlighted);

  // Related cases: dotted C4 qualified name, DOT cluster vs same-named node, simple label, ambiguous repeated label
  const c4Worker = await inspectSourceJump("c4-component", '[data-puml-hit][data-qualified-name="notifications.worker"] text', "click");
  assert(c4Worker.highlighted.includes('Container_Boundary(worker, "Notification Worker")'), c4Worker.highlighted);
  const repairBand = await inspectSourceJump("staged-process", 'g.cluster[data-puml-hit][id="clust2"] text', "click");
  assert(repairBand.highlighted.includes("subgraph cluster_repair"), repairBand.highlighted);
  const repairStep = await inspectSourceJump("staged-process", 'g.node[data-puml-hit][id="node11"]', "click");
  assert(repairStep.highlighted.includes('repair [label="Repair"]'), repairStep.highlighted);
  const storyBook = await inspectSourceJump("story-map", 'text[data-puml-hit]:has-text("Book")', "click");
  assert(storyBook.highlighted.includes("<b>Book</b>"), storyBook.highlighted);
  assert(!/^\s*title\b/m.test(storyBook.highlighted));
  const ambiguousLane = await inspectSourceJump("swimlane", 'text[data-puml-hit]:has-text("Employee")', "click");
  assert.equal(ambiguousLane.lines, "");
  assert.equal(ambiguousLane.jumpVisible, false);
  if (await techDisclosure.evaluate((el) => el.open)) await techDisclosure.locator("> summary").click();

  // Keyboard-only popover flow: constant O(1) focus to commands without focus trap or mouse-click change
  await nav.locator('a[href="#roadmap-tree"]').click();
  await page.waitForFunction(() => location.hash === "#roadmap-tree");
  const firstRoadmapHit = page.locator("#stage-canvas [data-puml-hit]").first();
  const firstRoadmapId = await firstRoadmapHit.getAttribute("data-puml-hit");
  await firstRoadmapHit.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => document.activeElement?.id), "popover-jump");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "popover-copy");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "prompt-include-ref");
  await page.keyboard.press("Escape");
  assert.equal(await popover.isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute?.("data-puml-hit")), firstRoadmapId);

  // Keyboard Space on matched UML entity -> no stray activation, Shift+Tab Close returns focus, Enter Jump focuses #source
  await nav.locator('a[href="#uml-class"]').click();
  await page.waitForFunction(() => location.hash === "#uml-class");
  const orderEl = page.locator('#stage-canvas [data-puml-hit][data-qualified-name="Order"]').first();
  const orderHitId = await orderEl.getAttribute("data-puml-hit");
  await orderEl.focus();
  await page.keyboard.press(" ");
  await popover.waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => document.activeElement?.id), "popover-jump");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "popover-close");
  await page.keyboard.press("Enter");
  assert.equal(await popover.isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute?.("data-puml-hit")), orderHitId);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute?.("data-qualified-name")), "ExpressOrder");
  await orderEl.focus();
  await page.keyboard.press(" ");
  await popover.waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => document.activeElement?.id), "popover-jump");
  await page.keyboard.press("Enter");
  assert.equal(await popover.isHidden(), true);
  assert.equal(await techDisclosure.evaluate((el) => el.open), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "source");
  assert((await source.locator(".highlight").allTextContents()).join("\n").includes("class Order {"));
  if (await techDisclosure.evaluate((el) => el.open)) await techDisclosure.locator("> summary").click();

  // Keyboard Enter/Space on unmatched ambiguous label (swimlane Employee) focuses Copy note directly and copies note
  await nav.locator('a[href="#swimlane"]').click();
  await page.waitForFunction(() => location.hash === "#swimlane");
  const empEl = page.locator('#stage-canvas text[data-puml-hit]:has-text("Employee")').first();
  await empEl.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  assert.equal(await page.locator("#popover-jump").isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "popover-copy");
  await page.keyboard.press("Enter");
  assert((await page.evaluate(() => window.copied)).startsWith("Employee (Label):"));
  await page.keyboard.press("Escape");
  assert.equal(await popover.isHidden(), true);

  // Mouse click keeps focus outside the popover (unchanged mouse behavior)
  await nav.locator('a[href="#c4-context"]').click();
  await page.waitForFunction(() => location.hash === "#c4-context");
  await page.locator('#stage-canvas [data-puml-hit][data-qualified-name="portal"]').first().click();
  await popover.waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => document.getElementById("popover").contains(document.activeElement)), false);
  await page.locator("#name").click();
  assert.equal(await popover.isHidden(), true);

  // Narrow & short viewport with long scrollable popover keeps focused primary command visible inside both popover and window
  const prevViewport = page.viewportSize();
  await page.setViewportSize({ width: 360, height: 480 });
  await page.goto(url + "#wardley");
  await page.getByRole("heading", { name: "Wardley map", exact: true }).waitFor();
  const wardleyNode = page.locator('#stage-canvas g.node[data-puml-hit][id="node1"]').first();
  await wardleyNode.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  const narrowFocusVis = await page.evaluate(() => {
    const pop = document.getElementById("popover");
    const btn = document.activeElement;
    const pr = pop.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    return {
      activeId: btn?.id || "",
      scrollable: pop.scrollHeight > pop.clientHeight,
      inPopover: br.top >= pr.top - 1 && br.bottom <= pr.bottom + 1 && br.left >= pr.left - 1 && br.right <= pr.right + 1,
      inWindow: br.top >= -1 && br.bottom <= window.innerHeight + 1 && br.left >= -1 && br.right <= window.innerWidth + 1,
    };
  });
  assert.equal(narrowFocusVis.activeId, "popover-jump");
  assert.equal(narrowFocusVis.scrollable, true);
  assert.equal(narrowFocusVis.inPopover, true);
  assert.equal(narrowFocusVis.inWindow, true);
  await page.keyboard.press("Escape");
  if (prevViewport) await page.setViewportSize(prevViewport);
  await page.locator("#directory[open]").waitFor();

  for (const [parent, detail] of [["c4-context", "c4-dynamic"], ["c4-component", "c4-code"]]) {
    await nav.locator(`a[href="#${parent}"]`).click();
    await page.locator(`#related a[href="#${detail}"]`).click();
    assert.equal(await source.textContent(), text(examples.find(({ slug }) => slug === detail).sourcePath));
    await page.locator(`#related a[href="#${parent}"]`).click();
    assert(page.url().endsWith("#" + parent));
  }

  // Per-diagram Agent prompt drafts: before/after edits, lookalike headings, inside-block edits,
  // wrapping/deleting unmodified block, full replacement (including shared prefix), full clear, and card switching
  await nav.locator('a[href="#c4-dynamic"]').click();
  await page.getByRole("heading", { name: "C4 Dynamic", exact: true }).waitFor();
  const promptArea = page.locator("#prompt-area");
  const includeRef = page.locator("#prompt-include-ref");
  const beforeNote = "AUTHOR_BEFORE: include retry notes.";
  const headingLookalike = "Reference example from the Locus Draw PUML catalog:\nAUTHOR_AFTER_LOOKALIKE: keep this line.";
  const afterNote = "AUTHOR_AFTER_BLOCK: keep footer note.";
  await promptArea.fill(`${beforeNote}\n${headingLookalike}`);
  await includeRef.check();
  let promptVal = await promptArea.inputValue();
  assert(promptVal.includes(beforeNote) && promptVal.includes(headingLookalike));
  assert(promptVal.includes("```plantuml") && promptVal.includes("Submit details"));
  promptVal = promptVal.replace("Submit details", "Submit details [CUSTOM_INSIDE]");
  await promptArea.fill(promptVal);
  await promptArea.fill((await promptArea.inputValue()) + "\n" + afterNote);
  await includeRef.uncheck();
  const uncheckedVal = await promptArea.inputValue();
  assert(uncheckedVal.includes(beforeNote));
  assert(uncheckedVal.includes(headingLookalike));
  assert(uncheckedVal.includes(afterNote));
  assert(!uncheckedVal.includes("```plantuml"));
  await includeRef.check();
  const recheckedVal = await promptArea.inputValue();
  assert.equal((recheckedVal.match(/```plantuml/g) || []).length, 1);
  assert(recheckedVal.includes("Submit details [CUSTOM_INSIDE]"));
  assert(recheckedVal.includes(beforeNote) && recheckedVal.includes(headingLookalike) && recheckedVal.includes(afterNote));
  await page.locator("#copy-prompt").click();
  assert.equal(await page.evaluate(() => window.copied), recheckedVal);

  // Switch to another diagram: drafts and checkbox states stay isolated per diagram
  await nav.locator('a[href="#c4-context"]').click();
  await page.getByRole("heading", { name: "C4 context", exact: true }).waitFor();
  assert.equal(await includeRef.isChecked(), false);
  assert(!(await promptArea.inputValue()).includes(beforeNote));

  // Wrapping an unmodified reference block before & after, then unchecking removes only the block
  await promptArea.fill("Original");
  await includeRef.check();
  const wrapped = "LEAD_WRAP\n" + (await promptArea.inputValue()) + "\nTAIL_WRAP";
  await promptArea.fill(wrapped);
  await includeRef.uncheck();
  assert.equal(await promptArea.inputValue(), "LEAD_WRAP\nOriginal\nTAIL_WRAP");

  // Toggling the reference removes only catalog-added separators and preserves author newlines/paragraphs across cycles
  for (const [beforeText, afterText] of [
    ["Overview\n", ""],
    ["Overview\n\n", ""],
    ["Overview", "\n\nNext paragraph."],
    ["Write the steps.", "\n\n- First\n- Second"],
    ["Overview", "\nNext line."],
  ]) {
    await promptArea.fill(beforeText);
    await includeRef.check();
    if (afterText) await promptArea.fill((await promptArea.inputValue()) + afterText);
    for (let cycle = 0; cycle < 3; cycle += 1) {
      await includeRef.uncheck();
      assert.equal(await promptArea.inputValue(), beforeText + afterText);
      if (cycle < 2) await includeRef.check();
    }
  }
  // Manually deleting the block right after an author line preserves the author line and auto-unchecks
  await promptArea.fill("Author line");
  await includeRef.check();
  await promptArea.fill("Author line");
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), "Author line");
  await includeRef.check();
  assert((await promptArea.inputValue()).includes("Author line") && (await promptArea.inputValue()).includes("@startuml"));
  assert.equal(((await promptArea.inputValue()).match(/```plantuml/g) || []).length, 1);

  // Full replacement (disjoint AND shared-prefix) treats input as author draft and never turns it into the reference
  await promptArea.fill("Entirely new user draft");
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), "Entirely new user draft");
  await includeRef.check();
  const sharedPrefixBase = "Entirely new user draft";
  await promptArea.fill(`${sharedPrefixBase}\n\nFresh rewrite without any fence`);
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), `${sharedPrefixBase}\n\nFresh rewrite without any fence`);
  await includeRef.check();
  assert((await promptArea.inputValue()).includes("Fresh rewrite without any fence"));
  assert((await promptArea.inputValue()).includes("@startuml"));
  await includeRef.uncheck();
  assert.equal(await promptArea.inputValue(), `${sharedPrefixBase}\n\nFresh rewrite without any fence`);
  // Shared prefix starting with "Reference " on an initially empty draft + fenced full replacements
  await promptArea.fill("");
  await includeRef.check();
  await promptArea.fill("Reference notes for my team");
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), "Reference notes for my team");
  await includeRef.check();
  assert((await promptArea.inputValue()).includes("Reference notes for my team") && (await promptArea.inputValue()).includes("@startuml"));
  // Empty draft -> check -> replace with author fenced prompt (shared closing fence suffix)
  await promptArea.fill("");
  await includeRef.check();
  const userFenced = "Create a diagram:\n```plantuml\nUser -> API\n```";
  await promptArea.fill(userFenced);
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), userFenced);
  await includeRef.check();
  assert((await promptArea.inputValue()).includes(userFenced) && (await promptArea.inputValue()).includes("Permit Portal"));
  // Shared prefix + altered heading + fence + trailing footer
  await promptArea.fill("Original");
  await includeRef.check();
  const fencedFooter = "Original\n\nReference notes:\n```plantuml\nA -> B\n```\nKeep my footer!";
  await promptArea.fill(fencedFooter);
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), fencedFooter);
  // Shared prefix + exact heading + wholesale unrelated body replacement
  await promptArea.fill("Original");
  await includeRef.check();
  const wholesaleBody = "Original\n\nReference example from the Locus Draw PUML catalog:\n```plantuml\nX -> Y\n```";
  await promptArea.fill(wholesaleBody);
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), wholesaleBody);
  // Unchecked edit crossing saved insertAt appends cleanly at the end instead of prepending or splitting a line
  await promptArea.fill("Author before");
  await includeRef.check();
  await promptArea.fill((await promptArea.inputValue()) + "\nAuthor after");
  await includeRef.uncheck();
  await promptArea.fill("Author after");
  await includeRef.check();
  assert((await promptArea.inputValue()).startsWith("Author after\n\nReference example"));
  await includeRef.uncheck();
  await promptArea.fill("Write a fresh prompt");
  await includeRef.check();
  assert((await promptArea.inputValue()).startsWith("Write a fresh prompt\n\nReference example"));

  // Full clear while checked auto-unchecks, preserves "" across card switches, and restores diagram on re-check
  await promptArea.fill("");
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), "");
  await nav.locator('a[href="#c4-dynamic"]').click();
  await page.getByRole("heading", { name: "C4 Dynamic", exact: true }).waitFor();
  assert.equal(await includeRef.isChecked(), true);
  assert.equal(await promptArea.inputValue(), recheckedVal);
  await nav.locator('a[href="#c4-context"]').click();
  await page.getByRole("heading", { name: "C4 context", exact: true }).waitFor();
  assert.equal(await includeRef.isChecked(), false);
  assert.equal(await promptArea.inputValue(), "");
  await includeRef.check();
  assert((await promptArea.inputValue()).includes("@startuml"));
  await includeRef.uncheck();
  assert.equal(await promptArea.inputValue(), "");
  await page.locator("#name").focus();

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

  // Keyboard Copy note fallback (matched + unmatched) & controlled-Promise race safety
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator("#directory[open]").waitFor();
  await page.locator("#reset-filters").click();
  await nav.locator('a[href="#uml-class"]').click();
  await page.waitForFunction(() => location.hash === "#uml-class");
  const orderHitFallback = page.locator('#stage-canvas [data-puml-hit][data-qualified-name="Order"]').first();
  const orderFallbackId = await orderHitFallback.getAttribute("data-puml-hit");
  await orderHitFallback.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.locator("#manual[open]").waitFor();
  const orderManualSelected = await page.locator("#manual-text").evaluate((field) =>
    field.value.slice(field.selectionStart, field.selectionEnd));
  assert(orderManualSelected.includes("Order (Entity):") && orderManualSelected.includes("[Lines 9–12]"));
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => !document.getElementById("manual").open && document.activeElement?.id === "popover-copy"), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate((id) => document.getElementById("popover").hidden && document.activeElement?.getAttribute?.("data-puml-hit") === id, orderFallbackId), true);

  await nav.locator('a[href="#swimlane"]').click();
  await page.waitForFunction(() => location.hash === "#swimlane");
  const empHitFallback = page.locator('#stage-canvas text[data-puml-hit]:has-text("Employee")').first();
  await empHitFallback.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Enter");
  await page.locator("#manual[open]").waitFor();
  const empManualSelected = await page.locator("#manual-text").evaluate((field) =>
    field.value.slice(field.selectionStart, field.selectionEnd));
  assert(empManualSelected.startsWith("Employee (Label):") && !/\[Lines\s/.test(empManualSelected));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // Stale async clipboard rejection/resolution after newer copy or card switch must not pop #manual or overwrite #notice
  await nav.locator('a[href="#uml-class"]').click();
  await page.waitForFunction(() => location.hash === "#uml-class");
  await page.evaluate(() => {
    window.__clipQueue = [];
    navigator.clipboard.writeText = () => new Promise((res, rej) => { window.__clipQueue.push({ res, rej }); });
  });
  await orderHitFallback.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  const expressHitFallback = page.locator('#stage-canvas [data-puml-hit][data-qualified-name="ExpressOrder"]').first();
  await expressHitFallback.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const lateRejectState = await page.evaluate(async () => {
    window.__clipQueue[1].res();
    await Promise.resolve(); await Promise.resolve();
    window.__clipQueue[0].rej(new Error("Late reject A"));
    await Promise.resolve(); await Promise.resolve();
    return { manualOpen: document.getElementById("manual").open, notice: document.getElementById("notice").textContent };
  });
  assert.equal(lateRejectState.manualOpen, false);
  assert.equal(lateRejectState.notice, "Element note copied");
  await page.keyboard.press("Escape");

  // Late resolve A after Copy prompt B must not overwrite B notice, and late reject after card switch must stay silent
  await page.evaluate(() => { window.__clipQueue = []; });
  await orderHitFallback.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.locator("#copy-prompt").click();
  const lateResolveNotice = await page.evaluate(async () => {
    window.__clipQueue[1].res();
    await Promise.resolve(); await Promise.resolve();
    window.__clipQueue[0].res();
    await Promise.resolve(); await Promise.resolve();
    return document.getElementById("notice").textContent;
  });
  assert.equal(lateResolveNotice, "Agent prompt copied");

  await page.evaluate(() => { window.__clipQueue = []; });
  await orderHitFallback.focus();
  await page.keyboard.press("Enter");
  await popover.waitFor({ state: "visible" });
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await nav.locator('a[href="#treemap"]').click();
  await page.waitForFunction(() => location.hash === "#treemap");
  const cardSwitchManualOpen = await page.evaluate(async () => {
    window.__clipQueue[0].rej(new Error("Late reject after card switch"));
    await Promise.resolve(); await Promise.resolve();
    return document.getElementById("manual").open;
  });
  assert.equal(cardSwitchManualOpen, false);
  // Returning to a previously opened example reuses its object but starts a new visit.
  await page.evaluate(() => { window.__clipQueue = []; });
  await page.locator("#copy-prompt").click();
  await nav.locator('a[href="#uml-class"]').click();
  await page.waitForFunction(() => location.hash === "#uml-class");
  await nav.locator('a[href="#treemap"]').click();
  await page.waitForFunction(() => location.hash === "#treemap");
  await page.locator("#prompt-area").fill("New draft after returning to the same example");
  const stalePromptDialog = await page.evaluate(async () => {
    window.__clipQueue[0].rej(new Error("Previous visit"));
    await Promise.resolve();
    return document.getElementById("manual").open;
  });
  assert.equal(stalePromptDialog, false, "do not offer stale text after returning to the same example");

  // A fresh rejection on the current visit must still allow manual copying.
  await page.locator("#copy-prompt").click();
  await page.evaluate(() => window.__clipQueue[1].rej(new Error("Current visit")));
  await page.locator("#manual[open]").waitFor();
  assert.equal(await page.locator("#manual-text").inputValue(), "New draft after returning to the same example");
  await page.keyboard.press("Escape");

  // Editing the prompt or toggling its reference while Copy prompt is pending discards stale UI completions,
  // while leaving Copy source, Copy install, and Copy note unaffected.
  const promptCopyScope = await page.evaluate(async () => {
    const byId = (id) => document.getElementById(id);
    const pa = byId("prompt-area");
    const cb = byId("prompt-include-ref");
    const setPrompt = (val) => { pa.value = val; pa.dispatchEvent(new Event("input")); };
    const setRef = (checked) => {
      if (cb.checked !== checked) {
        cb.checked = checked;
        cb.dispatchEvent(new Event("change"));
      }
    };
    const settle = async (req, outcome) => {
      if (outcome === "reject") req.rej(new Error("Blocked"));
      else req.res();
      await Promise.resolve();
      await Promise.resolve();
      const manual = byId("manual");
      const field = byId("manual-text");
      const state = {
        manual: manual.open ? field.value : null,
        fullSelected: manual.open && field.selectionStart === 0 && field.selectionEnd === field.value.length,
        notice: byId("notice").textContent,
      };
      if (manual.open) manual.close();
      return state;
    };
    const runPromptCase = async (change, outcome) => {
      window.__clipQueue = [];
      setRef(false);
      setPrompt("Draft v1");
      if (change === "removeRef") setRef(true);
      byId("copy-prompt").click();
      const req = window.__clipQueue.shift();
      if (change === "edit") setPrompt("Draft v2");
      if (change === "removeRef") setRef(false);
      if (change === "addRef") setRef(true);
      const stale = await settle(req, outcome);
      byId("copy-prompt").click();
      const fresh = await settle(window.__clipQueue.shift(), "reject");
      return { stale, fresh, current: pa.value };
    };
    const runOtherDuringPromptEdit = async (trigger) => {
      window.__clipQueue = [];
      setRef(false);
      setPrompt("Before edit");
      trigger();
      const req = window.__clipQueue.shift();
      setPrompt("Edited while other copy is pending");
      return settle(req, "reject");
    };
    const tech = byId("tech-disclosure");
    const wasTechOpen = tech.open;
    tech.open = true;
    const out = {
      editReject: await runPromptCase("edit", "reject"),
      editResolve: await runPromptCase("edit", "resolve"),
      removeRefReject: await runPromptCase("removeRef", "reject"),
      removeRefResolve: await runPromptCase("removeRef", "resolve"),
      addRefReject: await runPromptCase("addRef", "reject"),
      addRefResolve: await runPromptCase("addRef", "resolve"),
      unchangedResolve: await runPromptCase("none", "resolve"),
      sourceDuringEdit: await runOtherDuringPromptEdit(() => byId("copy").click()),
      installDuringEdit: await runOtherDuringPromptEdit(() => byId("copy-install").click()),
      noteDuringEdit: await runOtherDuringPromptEdit(() => {
        document.querySelector("#stage-canvas [data-puml-hit]").dispatchEvent(new MouseEvent("click", { bubbles: true }));
        byId("popover-copy").click();
      }),
    };
    if (!byId("popover").hidden) byId("popover-close").click();
    tech.open = wasTechOpen;
    return out;
  });
  for (const key of ["editReject", "editResolve", "removeRefReject", "removeRefResolve", "addRefReject", "addRefResolve"]) {
    assert.equal(promptCopyScope[key].stale.manual, null, `${key}: stale manual must not open`);
    assert.equal(promptCopyScope[key].stale.notice, "", `${key}: stale notice must stay empty`);
    assert.equal(promptCopyScope[key].fresh.manual, promptCopyScope[key].current, `${key}: fresh reject must show current draft`);
    assert.equal(promptCopyScope[key].fresh.fullSelected, true, `${key}: fresh reject must select full text`);
  }
  assert.equal(promptCopyScope.unchangedResolve.stale.notice, "Agent prompt copied");
  assert(promptCopyScope.sourceDuringEdit.manual?.includes("@start"), "Copy source must remain unaffected by prompt edits");
  assert.equal(promptCopyScope.sourceDuringEdit.fullSelected, true);
  assert(promptCopyScope.installDuringEdit.manual?.includes("locus-draw-puml"), "Copy install must remain unaffected by prompt edits");
  assert.equal(promptCopyScope.installDuringEdit.fullSelected, true);
  assert.equal(promptCopyScope.noteDuringEdit.manual && promptCopyScope.noteDuringEdit.fullSelected, true, "Copy note must remain unaffected by prompt edits");

  // Blank and whitespace-only prompts disable Copy prompt without calling writeText,
  // re-enable on reference toggle / card switch / non-blank edit, and preserve surrounding spaces on real content.
  const copyPromptBtn = page.locator("#copy-prompt");
  await page.evaluate(() => { window.__clipQueue = []; });
  await promptArea.fill("");
  assert.equal(await copyPromptBtn.isDisabled(), true);
  await promptArea.fill(" \n\t ");
  assert.equal(await copyPromptBtn.isDisabled(), true);
  await page.evaluate(() => {
    document.getElementById("copy-prompt").click();
  });
  assert.equal(await page.evaluate(() => window.__clipQueue.length), 0);
  assert.equal(await page.locator("#notice").textContent(), "");
  assert.equal(await page.evaluate(() => document.getElementById("manual").open), false);

  // Toggling Include catalog example as reference re-enables Copy prompt, and unchecking disables it again.
  await includeRef.check();
  assert.equal(await copyPromptBtn.isDisabled(), false);
  await includeRef.uncheck();
  assert.equal(await copyPromptBtn.isDisabled(), true);

  // Switching cards updates disabled state per draft; other copy buttons remain enabled while prompt is blank.
  await nav.locator('a[href="#uml-class"]').click();
  await page.waitForFunction(() => location.hash === "#uml-class");
  assert.equal(await copyPromptBtn.isDisabled(), false);
  await nav.locator('a[href="#treemap"]').click();
  await page.waitForFunction(() => location.hash === "#treemap");
  assert.equal(await copyPromptBtn.isDisabled(), true);
  assert.equal(await page.locator("#copy-install").isDisabled(), false);

  // Re-entering meaningful text with surrounding whitespace re-enables Copy prompt and preserves exact text on resolve and reject.
  const paddedPrompt = "\n  Keep these spaces.\n";
  await promptArea.fill(paddedPrompt);
  assert.equal(await copyPromptBtn.isDisabled(), false);
  await page.evaluate(() => {
    window.__clipQueue = [];
    navigator.clipboard.writeText = (text) => new Promise((res, rej) => { window.__clipQueue.push({ text, res, rej }); });
  });
  await copyPromptBtn.click();
  const paddedOk = await page.evaluate(async () => {
    const req = window.__clipQueue.shift();
    req.res();
    await Promise.resolve(); await Promise.resolve();
    return { written: req.text, notice: document.getElementById("notice").textContent };
  });
  assert.equal(paddedOk.written, paddedPrompt);
  assert.equal(paddedOk.notice, "Agent prompt copied");
  await copyPromptBtn.click();
  await page.evaluate(() => window.__clipQueue.shift().rej(new Error("Blocked padded")));
  await page.locator("#manual[open]").waitFor();
  assert.equal(await page.locator("#manual-text").evaluate((f) => f.value.slice(f.selectionStart, f.selectionEnd)), paddedPrompt);
  await page.keyboard.press("Escape");

  // Pending Copy prompt cleared to blank before settling must still discard stale completion.
  await page.evaluate(() => { window.__clipQueue = []; });
  await copyPromptBtn.click();
  await promptArea.fill("");
  assert.equal(await copyPromptBtn.isDisabled(), true);
  const clearedPending = await page.evaluate(async () => {
    window.__clipQueue.shift().rej(new Error("Cleared while pending"));
    await Promise.resolve(); await Promise.resolve();
    return { manualOpen: document.getElementById("manual").open, notice: document.getElementById("notice").textContent };
  });
  assert.equal(clearedPending.manualOpen, false);
  assert.equal(clearedPending.notice, "");

  await page.locator("#help").click();
  assert((await page.locator("#command").textContent()).endsWith("treemap.puml"));
  await page.keyboard.press("Escape");
  await noOverflow();

  // Percent-encoded hash deep-links decode once on initial load, hashchange, hiding filter, and history back/forward.
  const deepPage = await browser.newPage({ offline: true });
  t.after(() => deepPage.close());
  deepPage.setDefaultTimeout(5_000);
  deepPage.on("pageerror", (error) => errors.push(error.message));
  deepPage.on("request", (request) => {
    if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
  });
  await deepPage.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value) => { window.copied = value; } },
    });
  });
  const umlExpected = text(examples.find((entry) => entry.slug === "uml-class").sourcePath);
  const seqExpected = text(examples.find((entry) => entry.slug === "sequence").sourcePath);
  const readActive = async () => deepPage.evaluate(() => {
    window.copied = null;
    document.getElementById("tech-disclosure").open = true;
    document.getElementById("copy").click();
    return {
      hash: location.hash,
      name: document.getElementById("name").textContent,
      activeHref: document.querySelector('#links a[aria-current="true"]')?.getAttribute("href") ?? null,
      source: document.getElementById("source").textContent,
      query: document.getElementById("query").value,
    };
  });

  // Initial open with percent-encoded hyphen (#uml%2Dclass) selects UML class and copies its exact source.
  await deepPage.goto(`${url}#uml%2Dclass`);
  const encodedOpen = await readActive();
  assert.equal(encodedOpen.hash, "#uml%2Dclass");
  assert.equal(encodedOpen.name, "UML class");
  assert.equal(encodedOpen.activeHref, "#uml-class");
  assert.equal(encodedOpen.source, umlExpected);
  assert.equal(await deepPage.evaluate(() => window.copied), umlExpected);

  // Initial open with percent-encoded first character (#%75ml-class) also selects UML class.
  await deepPage.goto("about:blank");
  await deepPage.goto(`${url}#%75ml-class`);
  const encodedFirst = await readActive();
  assert.equal(encodedFirst.hash, "#%75ml-class");
  assert.equal(encodedFirst.name, "UML class");
  assert.equal(encodedFirst.activeHref, "#uml-class");
  assert.equal(encodedFirst.source, umlExpected);

  // Save a prompt draft on UML class, filter to hide UML class, then open #uml%2Dclass via hashchange.
  await deepPage.locator("#prompt-area").fill("Encoded hash draft for UML class");
  await deepPage.locator("#query").fill("sequence");
  assert.equal(await deepPage.locator("#name").textContent(), "Sequence");
  await deepPage.evaluate(() => { location.hash = "#uml%2Dclass"; });
  await deepPage.waitForFunction(() => document.getElementById("name").textContent === "UML class");
  const afterFilter = await readActive();
  assert.equal(afterFilter.hash, "#uml%2Dclass");
  assert.equal(afterFilter.query, "");
  assert.equal(afterFilter.activeHref, "#uml-class");
  assert.equal(afterFilter.source, umlExpected);
  assert.equal(await deepPage.evaluate(() => window.copied), umlExpected);
  assert.equal(await deepPage.locator("#prompt-area").inputValue(), "Encoded hash draft for UML class");

  // History back and forward across percent-encoded and literal hashes restore the right diagram and draft.
  await deepPage.locator('#links a[href="#sequence"]').click();
  await deepPage.waitForFunction(() => location.hash === "#sequence");
  assert.equal(await deepPage.locator("#name").textContent(), "Sequence");
  await deepPage.goBack();
  await deepPage.waitForFunction(() => location.hash === "#uml%2Dclass");
  const afterBack = await readActive();
  assert.equal(afterBack.name, "UML class");
  assert.equal(afterBack.activeHref, "#uml-class");
  assert.equal(afterBack.source, umlExpected);
  assert.equal(await deepPage.locator("#prompt-area").inputValue(), "Encoded hash draft for UML class");
  await deepPage.goForward();
  await deepPage.waitForFunction(() => location.hash === "#sequence");
  const afterForward = await readActive();
  assert.equal(afterForward.name, "Sequence");
  assert.equal(afterForward.activeHref, "#sequence");
  assert.equal(afterForward.source, seqExpected);

  // Double-encoded (#uml%252Dclass) and malformed (#uml%ZZclass) fragments must not double-decode or throw.
  for (const rawHash of ["#uml%252Dclass", "#uml%ZZclass"]) {
    await deepPage.goto("about:blank");
    await deepPage.goto(`${url}${rawHash}`);
    assert.equal(await deepPage.locator("#name").textContent(), "C4 context");
    assert.equal(await deepPage.locator('#links a[aria-current="true"]').getAttribute("href"), "#c4-context");
    await deepPage.locator("#query").fill("sequence");
    assert.equal(await deepPage.locator("#name").textContent(), "Sequence");
    await deepPage.evaluate((h) => new Promise((done) => {
      window.addEventListener("hashchange", done, { once: true });
      location.hash = h;
    }), rawHash);
    assert.equal(await deepPage.locator("#name").textContent(), "Sequence");
    assert.equal(await deepPage.locator("#query").inputValue(), "sequence");
  }

  // Jump to source scrolls to the actual matched line (even at the end of a tall range in narrow/short viewports),
  // preserves full range highlighting, resets stale #source horizontal scroll, and keeps Walk through the source intact.
  const jumpPage = await browser.newPage({ offline: true, viewport: { width: 320, height: 320 } });
  t.after(() => jumpPage.close());
  jumpPage.setDefaultTimeout(5_000);
  jumpPage.on("pageerror", (error) => errors.push(error.message));
  jumpPage.on("request", (request) => {
    if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
  });
  const readJumpRect = (lineNum) => jumpPage.evaluate((ownLine) => {
    const src = document.getElementById("source");
    const line = src.children[ownLine - 1];
    const sr = src.getBoundingClientRect();
    const lr = line.getBoundingClientRect();
    const highlighted = [...src.querySelectorAll(".highlight")].map((el) => Number(el.dataset.number));
    return {
      highlighted,
      insideSource: lr.top >= sr.top - 1 && lr.bottom <= sr.bottom + 1,
      insideViewport: lr.top >= -1 && lr.bottom <= window.innerHeight + 1,
      scrollLeft: Math.round(src.scrollLeft),
      focused: document.activeElement === src,
    };
  }, lineNum);

  for (const check of [
    { slug: "roadmap-tree", matchText: "Update runbooks", ownLine: 40, firstLine: 29, lastLine: 40 },
    { slug: "wardley", matchSvgTitle: "moveLegend", ownLine: 14, firstLine: 6, lastLine: 14 },
  ]) {
    const expectedRange = Array.from({ length: check.lastLine - check.firstLine + 1 }, (_, i) => check.firstLine + i);
    for (const via of ["click", "keyboard"]) {
      await jumpPage.goto("about:blank");
      await jumpPage.goto(`${url}#${check.slug}`);
      await jumpPage.evaluate(() => {
        document.getElementById("tech-disclosure").open = true;
        const src = document.getElementById("source");
        src.scrollLeft = src.scrollWidth;
        src.scrollTop = src.scrollHeight;
      });
      const idx = await jumpPage.evaluate((c) => {
        const hits = [...document.querySelectorAll("#stage-canvas [data-puml-hit]")];
        return hits.findIndex((el) => c.matchSvgTitle
          ? (el.querySelector(":scope > title")?.textContent?.trim() || "") === c.matchSvgTitle
          : (el.textContent || "").replace(/\s+/g, " ").trim() === c.matchText);
      }, check);
      assert.notEqual(idx, -1, `${check.slug}: target hit not found`);
      const target = jumpPage.locator("#stage-canvas [data-puml-hit]").nth(idx);
      if (via === "click") {
        await target.click();
        await jumpPage.waitForFunction(() => document.getElementById("popover").hidden === false);
        await jumpPage.locator("#popover-jump").click();
      } else {
        await target.focus();
        await jumpPage.keyboard.press("Enter");
        await jumpPage.waitForFunction(() => document.getElementById("popover").hidden === false);
        await jumpPage.keyboard.press("Enter");
      }
      const vis = await readJumpRect(check.ownLine);
      assert.deepEqual(vis.highlighted, expectedRange, `${check.slug} (${via}): full note range must stay highlighted`);
      assert.equal(vis.insideSource, true, `${check.slug} (${via}): target line must stay visible inside #source`);
      assert.equal(vis.insideViewport, true, `${check.slug} (${via}): target line must stay visible inside viewport`);
      assert.equal(vis.scrollLeft, 0, `${check.slug} (${via}): #source.scrollLeft must reset to 0`);
      assert.equal(vis.focused, true, `${check.slug} (${via}): #source must receive focus`);
    }
  }

  // Walk through the source range button (no focusLine) still highlights the full range and scrolls to its first line.
  await jumpPage.goto("about:blank");
  await jumpPage.goto(`${url}#roadmap-tree`);
  await jumpPage.evaluate(() => {
    document.getElementById("tech-disclosure").open = true;
    document.getElementById("walkthrough").open = true;
    const src = document.getElementById("source");
    src.scrollLeft = src.scrollWidth;
    src.scrollTop = src.scrollHeight;
  });
  await jumpPage.locator('#notes button[aria-label="Show source lines 29–40"]').click();
  const walkVis = await readJumpRect(29);
  assert.equal(walkVis.highlighted[0], 29);
  assert.equal(walkVis.highlighted[walkVis.highlighted.length - 1], 40);
  assert.equal(walkVis.insideSource, true);
  assert.equal(walkVis.insideViewport, true);
  assert.equal(walkVis.scrollLeft, 0);
  assert.equal(walkVis.focused, true);

  // Ambiguous swimlane label still hides Jump to source.
  await jumpPage.goto("about:blank");
  await jumpPage.goto(`${url}#swimlane`);
  const empIdx = await jumpPage.evaluate(() =>
    [...document.querySelectorAll("#stage-canvas [data-puml-hit]")]
      .findIndex((el) => (el.textContent || "").trim() === "Employee"));
  assert.notEqual(empIdx, -1);
  await jumpPage.locator("#stage-canvas [data-puml-hit]").nth(empIdx).click();
  await jumpPage.waitForFunction(() => document.getElementById("popover").hidden === false);
  assert.equal(await jumpPage.locator("#popover-jump").isHidden(), true);

  // Switching diagrams or clicking Reset zoom resets #stage-viewport scroll to (0, 0) so the diagram opens from its
  // top/title, while typing a search filter that keeps the current diagram active and step-zooming preserve scroll.
  const stagePage = await browser.newPage({ offline: true, viewport: { width: 1280, height: 900 } });
  t.after(() => stagePage.close());
  stagePage.setDefaultTimeout(5_000);
  stagePage.on("pageerror", (error) => errors.push(error.message));
  stagePage.on("request", (request) => {
    if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
  });
  const waitZoomDone = () => stagePage.evaluate(() => new Promise((done) => {
    const anims = document.getElementById("stage-canvas").getAnimations();
    if (anims.length) Promise.allSettled(anims.map((a) => a.finished)).then(() => requestAnimationFrame(done));
    else requestAnimationFrame(done);
  }));
  const zoomMaxAndScroll = async () => {
    for (let k = 0; k < 5; k += 1) await stagePage.locator("#zoom-in").click();
    await waitZoomDone();
    await stagePage.evaluate(() => {
      const vp = document.getElementById("stage-viewport");
      vp.scrollTo(vp.scrollWidth, vp.scrollHeight);
    });
  };
  const readStageTop = () => stagePage.evaluate(() => {
    const vp = document.getElementById("stage-viewport");
    const vpr = vp.getBoundingClientRect();
    const title = vp.querySelector("svg g.title")?.getBoundingClientRect();
    return {
      top: Math.round(vp.scrollTop),
      left: Math.round(vp.scrollLeft),
      zoom: document.getElementById("zoom-reset").textContent,
      titleVisible: Boolean(title && title.top >= vpr.top - 1 && title.bottom <= vpr.bottom + 1),
    };
  });

  // 1. Zoomed/scrolled tall diagram -> another tall diagram via sidebar list resets #stage-viewport to (0, 0).
  await stagePage.goto(`${url}#c4-component`);
  await zoomMaxAndScroll();
  assert(await stagePage.evaluate(() => document.getElementById("stage-viewport").scrollTop > 200));
  await stagePage.locator('#links a[href="#c4-dynamic"]').click();
  await stagePage.waitForFunction(() => location.hash === "#c4-dynamic");
  await waitZoomDone();
  assert.deepEqual(await readStageTop(), { top: 0, left: 0, zoom: "100%", titleVisible: true });

  // 2. Zoomed/scrolled diagram -> another tall diagram via search resets #stage-viewport to (0, 0).
  await zoomMaxAndScroll();
  await stagePage.locator("#query").fill("c4-comp");
  await stagePage.waitForFunction(() => location.hash === "#c4-component");
  await waitZoomDone();
  assert.deepEqual(await readStageTop(), { top: 0, left: 0, zoom: "100%", titleVisible: true });

  // 3. Narrowing the search while the active diagram stays the same preserves #stage-viewport scroll and zoom.
  await stagePage.locator("#zoom-in").click();
  await waitZoomDone();
  await stagePage.evaluate(() => {
    const vp = document.getElementById("stage-viewport");
    vp.scrollTo(0, 220);
  });
  await stagePage.locator("#query").fill("c4-compo");
  await waitZoomDone();
  const keptWhileFiltering = await stagePage.evaluate(() => {
    const vp = document.getElementById("stage-viewport");
    return {
      hash: location.hash,
      top: Math.round(vp.scrollTop),
      zoom: document.getElementById("zoom-reset").textContent,
    };
  });
  assert.equal(keptWhileFiltering.hash, "#c4-component");
  assert.equal(keptWhileFiltering.zoom, "125%");
  assert.equal(keptWhileFiltering.top, 220);

  // 4. Step zoom-out keeps zoomed pan, while explicit Reset zoom returns to 100% at (0, 0) with title visible.
  await stagePage.locator("#query").fill("");
  await stagePage.locator('#links a[href="#c4-component"]').click();
  await stagePage.waitForFunction(() => location.hash === "#c4-component");
  await zoomMaxAndScroll();
  await stagePage.locator("#zoom-out").click();
  await waitZoomDone();
  const afterStepOut = await stagePage.evaluate(() => ({
    zoom: document.getElementById("zoom-reset").textContent,
    top: Math.round(document.getElementById("stage-viewport").scrollTop),
  }));
  assert.equal(afterStepOut.zoom, "200%");
  assert(afterStepOut.top > 100);
  await stagePage.locator("#zoom-reset").click();
  await waitZoomDone();
  assert.deepEqual(await readStageTop(), { top: 0, left: 0, zoom: "100%", titleVisible: true });

  // Switching diagrams via Back/Forward or hashchange closes stale diagram-bound modals (#viewer, #instructions)
  // while keeping same-diagram views, Escape focus restore, and intentional #manual copy snapshots intact.
  const modalPage = await browser.newPage({ offline: true, viewport: { width: 1280, height: 900 } });
  t.after(() => modalPage.close());
  modalPage.setDefaultTimeout(5_000);
  modalPage.on("pageerror", (error) => errors.push(error.message));
  modalPage.on("request", (request) => {
    if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
  });
  await modalPage.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Blocked modal test")) },
    });
  });
  await modalPage.goto(`${url}#c4-context`);
  await modalPage.locator("#zoom").click();
  await modalPage.waitForFunction(() => document.getElementById("viewer").open === true);
  // Same-example percent-encoded hash must not close the active viewer.
  await modalPage.evaluate(() => new Promise((done) => {
    window.addEventListener("hashchange", done, { once: true });
    location.hash = "#%634-context";
  }));
  assert.equal(await modalPage.evaluate(() => document.getElementById("viewer").open), true);
  await modalPage.keyboard.press("Escape");
  assert.equal(await modalPage.evaluate(() => document.activeElement?.id), "zoom");

  // Switching via Back/Forward closes stale #viewer, restores focus to #name, and re-opening shows current PNG/alt.
  await modalPage.evaluate(() => new Promise((done) => {
    window.addEventListener("hashchange", done, { once: true });
    location.hash = "#uml-class";
  }));
  await modalPage.locator("#zoom").click();
  await modalPage.waitForFunction(() => document.getElementById("viewer").open === true);
  const umlSrc = await modalPage.evaluate(() => document.getElementById("large").src);
  await modalPage.goBack();
  await modalPage.waitForFunction(() => location.hash === "#%634-context");
  assert.deepEqual(await modalPage.evaluate(() => ({
    name: document.getElementById("name").textContent,
    viewerOpen: document.getElementById("viewer").open,
    activeId: document.activeElement?.id || "",
  })), { name: "C4 context", viewerOpen: false, activeId: "name" });
  await modalPage.locator("#zoom").click();
  await modalPage.waitForFunction(() => document.getElementById("viewer").open === true);
  const c4Viewer = await modalPage.evaluate((prevSrc) => ({
    name: document.getElementById("viewer-name").textContent,
    altOk: document.getElementById("large").alt.startsWith("C4 context."),
    srcChanged: document.getElementById("large").src !== prevSrc,
  }), umlSrc);
  assert.deepEqual(c4Viewer, { name: "C4 context", altOk: true, srcChanged: true });
  await modalPage.goForward();
  await modalPage.waitForFunction(() => location.hash === "#uml-class");
  assert.equal(await modalPage.evaluate(() => document.getElementById("viewer").open), false);

  // Switching via percent-encoded hash closes stale #instructions and re-opening shows updated CLI command.
  await modalPage.locator("#help").click();
  await modalPage.waitForFunction(() => document.getElementById("instructions").open === true);
  await modalPage.evaluate(() => new Promise((done) => {
    window.addEventListener("hashchange", done, { once: true });
    location.hash = "#%73equence";
  }));
  assert.deepEqual(await modalPage.evaluate(() => ({
    name: document.getElementById("name").textContent,
    instructionsOpen: document.getElementById("instructions").open,
    activeId: document.activeElement?.id || "",
  })), { name: "Sequence", instructionsOpen: false, activeId: "name" });
  await modalPage.locator("#help").click();
  await modalPage.waitForFunction(() => document.getElementById("instructions").open === true);
  assert((await modalPage.locator("#command").textContent()).endsWith("sequence.puml"));
  await modalPage.keyboard.press("Escape");

  // Blocked clipboard #manual snapshot and unsaved prompt draft stay intact across Back/Forward.
  const unsavedDraft = "Keep this unsaved manual snapshot";
  await modalPage.locator("#prompt-area").fill(unsavedDraft);
  await modalPage.locator("#copy-prompt").click();
  await modalPage.waitForFunction(() => document.getElementById("manual").open === true);
  await modalPage.goBack();
  await modalPage.waitForFunction(() => location.hash === "#uml-class");
  assert.deepEqual(await modalPage.evaluate(() => {
    const field = document.getElementById("manual-text");
    return {
      manualOpen: document.getElementById("manual").open,
      manualText: field.value,
      fullSelected: field.selectionStart === 0 && field.selectionEnd === field.value.length,
    };
  }), { manualOpen: true, manualText: unsavedDraft, fullSelected: true });
  await modalPage.keyboard.press("Escape");
  await modalPage.goForward();
  await modalPage.waitForFunction(() => location.hash === "#%73equence");
  assert.equal(await modalPage.locator("#prompt-area").inputValue(), unsavedDraft);

  // Closing #manual when its trigger disappeared (hidden #popover-copy or disabled #copy-prompt)
  // must restore visible focus to #name -> Tab -> #zoom-out, while keeping same-diagram Close
  // returning focus to the accessible trigger and preserving snapshots/drafts.
  const navigateHash = async (targetPage, hash) => {
    await targetPage.evaluate((nextHash) => {
      window.__hashFired = false;
      window.addEventListener("hashchange", () => { window.__hashFired = true; }, { once: true });
      location.hash = nextHash;
    }, hash);
    await targetPage.waitForFunction(() => window.__hashFired === true, null, { timeout: 2_000 });
  };
  const readFocus = (targetPage) => targetPage.evaluate(() => {
    const el = document.activeElement;
    const rect = el?.getBoundingClientRect?.();
    const style = el instanceof Element ? getComputedStyle(el) : null;
    const visible = Boolean(
      el instanceof Element && el !== document.body && el !== document.documentElement
      && rect && rect.width > 0 && rect.height > 0
      && style && style.display !== "none" && style.visibility !== "hidden"
      && !el.closest("[hidden]")
      && !el.closest("details:not([open]) > :not(summary)")
    );
    const inViewport = Boolean(
      rect && rect.width > 0 && rect.height > 0
      && rect.bottom > 0 && rect.top < window.innerHeight
      && rect.right > 0 && rect.left < window.innerWidth
    );
    return {
      id: el?.id || "",
      ariaLabel: el?.getAttribute?.("aria-label") || "",
      visible,
      inViewport,
      manualOpen: Boolean(document.getElementById("manual")?.open),
      popoverHidden: Boolean(document.getElementById("popover")?.hidden),
    };
  });
  const dismissManual = async (targetPage, trigger) => {
    const armed = await targetPage.evaluate(() => {
      const dialog = document.getElementById("manual");
      if (!dialog || !dialog.open) return false;
      window.__manualClosed = false;
      dialog.addEventListener("close", () => { window.__manualClosed = true; }, { once: true });
      return true;
    });
    assert.equal(armed, true, "#manual must be open before dismissal");
    await trigger();
    await targetPage.waitForFunction(() => window.__manualClosed === true, null, { timeout: 2_000 });
    const state = await readFocus(targetPage);
    assert.equal(state.manualOpen, false);
    return state;
  };
  const openOrderCopyNote = async (targetPage) => {
    const orderHit = targetPage.locator('[data-puml-hit][aria-label^="Order ("]').first();
    await orderHit.focus();
    await targetPage.keyboard.press("Enter");
    await targetPage.locator("#popover").waitFor({ state: "visible", timeout: 2_000 });
    if (await targetPage.evaluate(() => document.activeElement?.id) === "popover-jump") {
      await targetPage.keyboard.press("Tab");
    }
    assert.equal(await targetPage.evaluate(() => document.activeElement?.id), "popover-copy");
    await targetPage.keyboard.press("Enter");
    await targetPage.waitForFunction(() => document.getElementById("manual").open === true, null, { timeout: 2_000 });
  };

  // Desktop: hidden #popover-copy after Back -> Escape restores #name -> Tab -> #zoom-out, keeping draft/snapshot.
  await modalPage.goto(`${url}#c4-context`);
  await navigateHash(modalPage, "#uml-class");
  await modalPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
  const focusDraft = "Keep this UML draft across manual focus restore";
  await modalPage.locator("#prompt-area").fill(focusDraft);
  await openOrderCopyNote(modalPage);
  const noteSnap = await modalPage.locator("#manual-text").inputValue();
  assert(noteSnap.includes("Order (Entity):"));
  await modalPage.goBack({ timeout: 2_000 });
  await modalPage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
  assert.equal(await modalPage.evaluate(() => document.getElementById("manual").open), true);
  assert.equal(await modalPage.locator("#manual-text").inputValue(), noteSnap);
  const afterBackEsc = await dismissManual(modalPage, () => modalPage.keyboard.press("Escape"));
  assert.deepEqual({ id: afterBackEsc.id, visible: afterBackEsc.visible, inViewport: afterBackEsc.inViewport, popoverHidden: afterBackEsc.popoverHidden },
    { id: "name", visible: true, inViewport: true, popoverHidden: true });
  await modalPage.keyboard.press("Tab");
  const afterBackTab = await readFocus(modalPage);
  assert.deepEqual({ id: afterBackTab.id, visible: afterBackTab.visible }, { id: "zoom-out", visible: true });

  // Desktop: Forward preserves draft; same-example encoded hash + Close click keeps #popover open and returns to #popover-copy.
  await modalPage.goForward({ timeout: 2_000 });
  await modalPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
  assert.equal(await modalPage.locator("#prompt-area").inputValue(), focusDraft);
  await openOrderCopyNote(modalPage);
  await navigateHash(modalPage, "#%75ml-class");
  const afterSameClose = await dismissManual(modalPage, () => modalPage.locator("#manual form button").click());
  assert.deepEqual({ id: afterSameClose.id, visible: afterSameClose.visible, popoverHidden: afterSameClose.popoverHidden },
    { id: "popover-copy", visible: true, popoverHidden: false });
  await modalPage.keyboard.press("Escape");
  const afterPopoverEsc = await readFocus(modalPage);
  assert.equal(afterPopoverEsc.popoverHidden, true);
  assert(afterPopoverEsc.ariaLabel.startsWith("Order ("));

  // Desktop: disabled #copy-prompt after Back to blank-prompt diagram -> keyboard Close restores #name -> Tab -> #zoom-out.
  await modalPage.goto(`${url}#c4-context`);
  await modalPage.locator("#prompt-area").fill("   ");
  await navigateHash(modalPage, "#uml-class");
  await modalPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
  await modalPage.locator("#copy-prompt").focus();
  await modalPage.keyboard.press("Enter");
  await modalPage.waitForFunction(() => document.getElementById("manual").open === true, null, { timeout: 2_000 });
  await modalPage.goBack({ timeout: 2_000 });
  await modalPage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
  assert.equal(await modalPage.locator("#copy-prompt").isDisabled(), true);
  const afterDisabledClose = await dismissManual(modalPage, async () => {
    await modalPage.keyboard.press("Tab");
    await modalPage.keyboard.press("Enter");
  });
  assert.deepEqual({ id: afterDisabledClose.id, visible: afterDisabledClose.visible, inViewport: afterDisabledClose.inViewport },
    { id: "name", visible: true, inViewport: true });
  await modalPage.keyboard.press("Tab");
  const afterDisabledTab = await readFocus(modalPage);
  assert.deepEqual({ id: afterDisabledTab.id, visible: afterDisabledTab.visible }, { id: "zoom-out", visible: true });

  // Narrow viewport (320x568): Close click on same diagram returns to #popover-copy; Close after Back restores #name -> Tab -> #zoom-out.
  const narrowModalPage = await browser.newPage({ offline: true, viewport: { width: 320, height: 568 } });
  t.after(() => narrowModalPage.close());
  narrowModalPage.setDefaultTimeout(5_000);
  narrowModalPage.on("pageerror", (error) => errors.push(error.message));
  narrowModalPage.on("request", (request) => {
    if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
  });
  await narrowModalPage.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Blocked narrow modal test")) },
    });
  });
  await narrowModalPage.goto(`${url}#c4-context`);
  await navigateHash(narrowModalPage, "#uml-class");
  await narrowModalPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
  await openOrderCopyNote(narrowModalPage);
  const narrowSameClose = await dismissManual(narrowModalPage, () => narrowModalPage.locator("#manual form button").click());
  assert.deepEqual({ id: narrowSameClose.id, visible: narrowSameClose.visible, popoverHidden: narrowSameClose.popoverHidden },
    { id: "popover-copy", visible: true, popoverHidden: false });
  await narrowModalPage.keyboard.press("Enter");
  await narrowModalPage.waitForFunction(() => document.getElementById("manual").open === true, null, { timeout: 2_000 });
  await narrowModalPage.goBack({ timeout: 2_000 });
  await narrowModalPage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
  assert.equal(await narrowModalPage.evaluate(() => document.getElementById("manual").open), true);
  const narrowBackClose = await dismissManual(narrowModalPage, () => narrowModalPage.locator("#manual form button").click());
  assert.deepEqual({ id: narrowBackClose.id, visible: narrowBackClose.visible, inViewport: narrowBackClose.inViewport, popoverHidden: narrowBackClose.popoverHidden },
    { id: "name", visible: true, inViewport: true, popoverHidden: true });
  await narrowModalPage.keyboard.press("Tab");
  const narrowBackTab = await readFocus(narrowModalPage);
  assert.deepEqual({ id: narrowBackTab.id, visible: narrowBackTab.visible }, { id: "zoom-out", visible: true });

  // Keyboard activation of #empty-reset (via real Tab -> Enter/Space) returns visible focus to #query
  // without leaking Space into the input, while touch tap does not focus #query (avoiding virtual keyboard)
  // and regular #reset-filters keeps its existing focus behavior.
  const emptyResetDraft = "Distinctive UML draft kept across empty-reset";
  for (const cfg of [
    { viewport: { width: 1280, height: 900 }, hasTouch: false },
    { viewport: { width: 320, height: 568 }, hasTouch: true },
  ]) {
    const emptyCtx = await browser.newContext({ offline: true, viewport: cfg.viewport, hasTouch: cfg.hasTouch });
    try {
      const emptyPage = await emptyCtx.newPage();
      emptyPage.setDefaultTimeout(4_000);
      emptyPage.on("pageerror", (error) => errors.push(error.message));
      emptyPage.on("request", (request) => {
        if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
      });
      await emptyPage.goto(`${url}#uml-class`);
      await emptyPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
      await emptyPage.locator("#prompt-area").fill(emptyResetDraft);

      for (const key of ["Enter", " "]) {
        await emptyPage.locator("#query").fill("no-such-diagram-xyz");
        await emptyPage.waitForFunction(() => !document.getElementById("empty").hidden, null, { timeout: 2_000 });
        let reachedEmptyReset = false;
        for (let i = 0; i < 8; i += 1) {
          await emptyPage.keyboard.press("Tab");
          if (await emptyPage.evaluate(() => document.activeElement?.id) === "empty-reset") {
            reachedEmptyReset = true;
            break;
          }
        }
        assert.equal(reachedEmptyReset, true, "Tab from #query must reach #empty-reset");
        await emptyPage.keyboard.press(key);
        await emptyPage.waitForFunction(() => document.getElementById("empty").hidden === true, null, { timeout: 2_000 });
        const afterReset = await emptyPage.evaluate(() => {
          const el = document.activeElement;
          const rect = el?.getBoundingClientRect?.();
          const cur = document.querySelector('#links a[aria-current="true"]');
          return {
            id: el?.id || "",
            queryVal: document.getElementById("query").value,
            inViewport: Boolean(rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight),
            visibleLinks: [...document.querySelectorAll("#links a")].filter((a) => !a.hidden).length,
            hash: location.hash,
            curHref: cur?.getAttribute("href") || "",
            heading: document.getElementById("name").textContent,
          };
        });
        assert.deepEqual(afterReset, {
          id: "query",
          queryVal: "",
          inViewport: true,
          visibleLinks: examples.length,
          hash: "#c4-context",
          curHref: "#c4-context",
          heading: "C4 context",
        });
        await emptyPage.keyboard.press("Tab");
        assert.equal(await emptyPage.evaluate(() => document.activeElement?.id), "family");
      }

      if (cfg.hasTouch) {
        await emptyPage.locator("#query").fill("no-such-diagram-xyz");
        await emptyPage.waitForFunction(() => !document.getElementById("empty").hidden, null, { timeout: 2_000 });
        await emptyPage.locator("#empty-reset").tap();
        await emptyPage.waitForFunction(() => document.getElementById("empty").hidden === true, null, { timeout: 2_000 });
        const afterTap = await emptyPage.evaluate(() => ({
          focusedId: document.activeElement?.id || "",
          visibleLinks: [...document.querySelectorAll("#links a")].filter((a) => !a.hidden).length,
          hash: location.hash,
          heading: document.getElementById("name").textContent,
        }));
        assert.notEqual(afterTap.focusedId, "query");
        assert.deepEqual({ visibleLinks: afterTap.visibleLinks, hash: afterTap.hash, heading: afterTap.heading },
          { visibleLinks: examples.length, hash: "#c4-context", heading: "C4 context" });
      } else {
        await emptyPage.locator("#query").fill("no-such-diagram-xyz");
        await emptyPage.waitForFunction(() => !document.getElementById("empty").hidden, null, { timeout: 2_000 });
        for (let i = 0; i < 4; i += 1) {
          await emptyPage.keyboard.press("Tab");
          if (await emptyPage.evaluate(() => document.activeElement?.id) === "reset-filters") break;
        }
        assert.equal(await emptyPage.evaluate(() => document.activeElement?.id), "reset-filters");
        await emptyPage.keyboard.press("Enter");
        await emptyPage.waitForFunction(() => document.getElementById("empty").hidden === true, null, { timeout: 2_000 });
        assert.equal(await emptyPage.evaluate(() => document.activeElement?.id), "reset-filters");
        await emptyPage.keyboard.press("Tab");
        assert.equal(await emptyPage.evaluate(() => document.activeElement?.tagName), "SUMMARY");
      }

      await emptyPage.locator("#query").fill("uml-class");
      await emptyPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
      assert.equal(await emptyPage.locator("#prompt-area").inputValue(), emptyResetDraft);
    } finally {
      await emptyCtx.close();
    }
  }

  // Switching to stacked mode (narrow resize or 200% CSS zoom) while keyboard focus is inside #links
  // must keep #directory open and keep the focused link visibly inside both #links and the viewport
  // before any subsequent Tab/Enter, while preserving auto-collapse outside #links, initial narrow state,
  // manual toggle, neighbor Tab/Shift+Tab, Enter auto-collapse, and unsaved drafts.
  const resizeDraft = "Distinctive UML draft kept across resize and 200% zoom";
  const inspectFocusedLinkVisibility = (targetPage) => targetPage.evaluate(() => {
    const el = document.activeElement;
    const navEl = document.getElementById("links");
    const r = el?.getBoundingClientRect?.();
    const nr = navEl.getBoundingClientRect();
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const clipLeft = Math.max(0, nr.left);
    const clipTop = Math.max(0, nr.top);
    const clipRight = Math.min(vw, nr.right);
    const clipBottom = Math.min(vh, nr.bottom);
    const interLeft = r ? Math.max(r.left, clipLeft) : 0;
    const interTop = r ? Math.max(r.top, clipTop) : 0;
    const interRight = r ? Math.min(r.right, clipRight) : 0;
    const interBottom = r ? Math.min(r.bottom, clipBottom) : 0;
    const visW = Math.max(0, interRight - interLeft);
    const visH = Math.max(0, interBottom - interTop);
    const fullyVisible = Boolean(
      r && r.width > 0 && r.height > 0
      && r.top >= clipTop - 2 && r.bottom <= clipBottom + 2
      && r.left >= clipLeft - 2 && r.right <= clipRight + 2
    );
    const hitEl = visW > 0 && visH > 0 ? document.elementFromPoint(interLeft + visW / 2, interTop + visH / 2) : null;
    return {
      directoryOpen: document.getElementById("directory").open,
      href: el?.getAttribute?.("href") || "",
      focusVisible: Boolean(el instanceof Element && el.matches(":focus-visible")),
      fullyVisible,
      hitMatches: Boolean(hitEl && el && (hitEl === el || el.contains(hitEl))),
      hash: location.hash,
    };
  });

  for (const mode of [
    {
      startVp: { width: 1280, height: 900 },
      shrink: (p) => p.setViewportSize({ width: 390, height: 844 }),
    },
    {
      startVp: { width: 960, height: 720 },
      shrink: (p) => p.addStyleTag({ content: "html { zoom: 200%; }" }),
    },
  ]) {
    const resizeCtx = await browser.newContext({ offline: true, viewport: mode.startVp });
    try {
      const resizePage = await resizeCtx.newPage();
      resizePage.setDefaultTimeout(4_000);
      resizePage.on("pageerror", (error) => errors.push(error.message));
      resizePage.on("request", (request) => {
        if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
      });
      await resizePage.goto(`${url}#uml-class`);
      await resizePage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
      await resizePage.locator("#prompt-area").fill(resizeDraft);

      // Reach middle link #kanban via genuine keyboard Tab from its preceding neighbor.
      await resizePage.locator('#links a[href="#staged-process"]').focus();
      await resizePage.keyboard.press("Tab");
      assert.equal(await resizePage.evaluate(() => document.activeElement?.getAttribute?.("href")), "#kanban");

      await mode.shrink(resizePage);
      await resizePage.waitForFunction(
        () => getComputedStyle(document.getElementById("directory")).position === "static",
        null,
        { timeout: 2_000 },
      );
      await resizePage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

      // Before any subsequent Tab/Enter/.focus(), #kanban must be visibly inside both #links and viewport and hit-testable.
      assert.deepEqual(await inspectFocusedLinkVisibility(resizePage), {
        directoryOpen: true,
        href: "#kanban",
        focusVisible: true,
        fullyVisible: true,
        hitMatches: true,
        hash: "#uml-class",
      });

      // Neighbor Tab/Shift+Tab stay in place inside #links, then Enter opens #kanban and collapses #directory.
      await resizePage.keyboard.press("Tab");
      assert.equal(await resizePage.evaluate(() => document.activeElement?.getAttribute?.("href")), "#journey");
      await resizePage.keyboard.press("Shift+Tab");
      assert.equal(await resizePage.evaluate(() => document.activeElement?.getAttribute?.("href")), "#kanban");
      await resizePage.keyboard.press("Shift+Tab");
      assert.equal(await resizePage.evaluate(() => document.activeElement?.getAttribute?.("href")), "#staged-process");
      await resizePage.keyboard.press("Tab");
      await resizePage.keyboard.press("Enter");
      await resizePage.waitForFunction(() => location.hash === "#kanban", null, { timeout: 2_000 });
      assert.deepEqual(await resizePage.evaluate(() => ({
        heading: document.getElementById("name").textContent,
        directoryOpen: document.getElementById("directory").open,
        activeId: document.activeElement?.id || "",
        curHref: document.querySelector('#links a[aria-current="true"]')?.getAttribute("href") || "",
      })), { heading: "Kanban board", directoryOpen: false, activeId: "name", curHref: "#kanban" });

      await resizePage.goBack({ timeout: 2_000 });
      await resizePage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
      assert.equal(await resizePage.locator("#prompt-area").inputValue(), resizeDraft);
    } finally {
      await resizeCtx.close();
    }
  }

  // Controls: initially narrow starts collapsed; focus outside #links (#query) auto-collapses on resize;
  // manual <summary> toggle works; same-mode desktop resize does not scroll the page.
  const narrowInitCtx = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 } });
  try {
    const narrowInitPage = await narrowInitCtx.newPage();
    narrowInitPage.setDefaultTimeout(4_000);
    await narrowInitPage.goto(`${url}#uml-class`);
    assert.equal(await narrowInitPage.evaluate(() => document.getElementById("directory").open), false);
  } finally {
    await narrowInitCtx.close();
  }
  const ctrlCtx = await browser.newContext({ offline: true, viewport: { width: 1280, height: 900 } });
  try {
    const ctrlPage = await ctrlCtx.newPage();
    ctrlPage.setDefaultTimeout(4_000);
    await ctrlPage.goto(`${url}#uml-class`);
    await ctrlPage.evaluate(() => window.scrollTo(0, 300));
    await ctrlPage.setViewportSize({ width: 1120, height: 900 });
    await ctrlPage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await ctrlPage.evaluate(() => Math.round(window.scrollY)), 300);
    await ctrlPage.locator("#query").focus();
    await ctrlPage.setViewportSize({ width: 390, height: 844 });
    await ctrlPage.waitForFunction(() => !document.getElementById("directory").open, null, { timeout: 2_000 });
    await ctrlPage.locator("#directory > summary").click();
    assert.equal(await ctrlPage.evaluate(() => document.getElementById("directory").open), true);
    await ctrlPage.locator("#directory > summary").click();
    assert.equal(await ctrlPage.evaluate(() => document.getElementById("directory").open), false);
  } finally {
    await ctrlCtx.close();
  }

  // Delayed clipboard rejection while #viewer or #instructions is open must defer #manual until that
  // dialog closes, then offer the text once only if the example, prompt, and copy operation remain current.
  const deferCtx = await browser.newContext({ offline: true, viewport: { width: 1280, height: 900 } });
  try {
    const deferPage = await deferCtx.newPage();
    deferPage.setDefaultTimeout(4_000);
    deferPage.on("pageerror", (error) => errors.push(error.message));
    deferPage.on("request", (request) => {
      if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
    });
    await deferPage.addInitScript(() => {
      window.__clipQueue = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: (value) => new Promise((res, rej) => { window.__clipQueue.push({ value, res, rej }); }),
        },
      });
    });
    const settleNextClip = async (outcome) => {
      await deferPage.evaluate((kind) => {
        const req = window.__clipQueue.shift();
        if (!req) throw new Error("Missing queued clipboard request");
        if (kind === "reject") req.rej(new Error("Delayed rejection"));
        else req.res();
      }, outcome);
      await deferPage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    const closeDialogByEscape = async (dialogId) => {
      const armed = await deferPage.evaluate((id) => {
        const d = document.getElementById(id);
        if (!d || !d.open) return false;
        window.__dialogClosed = false;
        d.addEventListener("close", () => { window.__dialogClosed = true; }, { once: true });
        return true;
      }, dialogId);
      assert.equal(armed, true, `#${dialogId} must be open before Escape`);
      await deferPage.keyboard.press("Escape");
      await deferPage.waitForFunction(() => window.__dialogClosed === true, null, { timeout: 2_000 });
      await deferPage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    const readModalState = () => deferPage.evaluate(() => {
      const field = document.getElementById("manual-text");
      const activeEl = document.activeElement;
      return {
        openDialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id),
        activeId: activeEl?.id || "",
        activeDialogId: activeEl?.closest?.("dialog")?.id || "",
        manualText: field.value,
        fullSelected: document.getElementById("manual").open && field.selectionStart === 0 && field.selectionEnd === field.value.length,
      };
    });

    const deferDraft = "Deferred manual copy draft on UML class";
    await deferPage.goto(`${url}#uml-class`);
    await deferPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
    await deferPage.locator("#prompt-area").fill(deferDraft);

    // 1. Rejection while #viewer is open defers #manual until #viewer closes, offers it once, and Escape returns to #zoom.
    await deferPage.locator("#copy-prompt").click();
    await deferPage.waitForFunction(() => window.__clipQueue.length === 1, null, { timeout: 2_000 });
    await deferPage.locator("#zoom").click();
    await deferPage.waitForFunction(() => document.getElementById("viewer").open === true, null, { timeout: 2_000 });
    await settleNextClip("reject");
    const whileViewerOpen = await readModalState();
    assert.deepEqual({ openDialogs: whileViewerOpen.openDialogs, activeDialogId: whileViewerOpen.activeDialogId },
      { openDialogs: ["viewer"], activeDialogId: "viewer" });
    await closeDialogByEscape("viewer");
    const afterViewerClosed = await readModalState();
    assert.deepEqual(afterViewerClosed, {
      openDialogs: ["manual"],
      activeId: "manual-text",
      activeDialogId: "manual",
      manualText: deferDraft,
      fullSelected: true,
    });
    await closeDialogByEscape("manual");
    assert.deepEqual(await deferPage.evaluate(() => ({
      openDialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id),
      activeId: document.activeElement?.id || "",
    })), { openDialogs: [], activeId: "zoom" });
    // Re-opening and closing #viewer must not re-open #manual a second time.
    await deferPage.locator("#zoom").click();
    await deferPage.waitForFunction(() => document.getElementById("viewer").open === true, null, { timeout: 2_000 });
    await closeDialogByEscape("viewer");
    assert.deepEqual(await deferPage.evaluate(() => ({
      openDialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id),
      activeId: document.activeElement?.id || "",
    })), { openDialogs: [], activeId: "zoom" });

    // 2. Repeat open/close of #instructions before rejection, then reject on 2nd open -> defers until 2nd close.
    await deferPage.locator("#copy-prompt").click();
    await deferPage.waitForFunction(() => window.__clipQueue.length === 1, null, { timeout: 2_000 });
    await deferPage.locator("#help").click();
    await deferPage.waitForFunction(() => document.getElementById("instructions").open === true, null, { timeout: 2_000 });
    await closeDialogByEscape("instructions");
    assert.deepEqual(await deferPage.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.id)), []);
    await deferPage.locator("#help").click();
    await deferPage.waitForFunction(() => document.getElementById("instructions").open === true, null, { timeout: 2_000 });
    await settleNextClip("reject");
    assert.deepEqual((await readModalState()).openDialogs, ["instructions"]);
    await closeDialogByEscape("instructions");
    const afterInstructionsClosed = await readModalState();
    assert.deepEqual(afterInstructionsClosed, {
      openDialogs: ["manual"],
      activeId: "manual-text",
      activeDialogId: "manual",
      manualText: deferDraft,
      fullSelected: true,
    });
    await closeDialogByEscape("manual");
    assert.equal(await deferPage.evaluate(() => document.activeElement?.id), "help");

    // 3. Navigating to another diagram while a deferred rejection is queued drops stale #manual cleanly.
    await deferPage.locator("#copy-prompt").click();
    await deferPage.waitForFunction(() => window.__clipQueue.length === 1, null, { timeout: 2_000 });
    await deferPage.locator("#help").click();
    await deferPage.waitForFunction(() => document.getElementById("instructions").open === true, null, { timeout: 2_000 });
    await settleNextClip("reject");
    await navigateHash(deferPage, "#c4-context");
    await deferPage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
    await deferPage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.deepEqual(await deferPage.evaluate(() => ({
      openDialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id),
      activeId: document.activeElement?.id || "",
    })), { openDialogs: [], activeId: "name" });
    await deferPage.goBack({ timeout: 2_000 });
    await deferPage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
    assert.equal(await deferPage.locator("#prompt-area").inputValue(), deferDraft);

    // 4. Delayed success while #viewer is open opens nothing during or after closing #viewer.
    await deferPage.locator("#copy-prompt").click();
    await deferPage.waitForFunction(() => window.__clipQueue.length === 1, null, { timeout: 2_000 });
    await deferPage.locator("#zoom").click();
    await deferPage.waitForFunction(() => document.getElementById("viewer").open === true, null, { timeout: 2_000 });
    await settleNextClip("resolve");
    assert.deepEqual((await readModalState()).openDialogs, ["viewer"]);
    await closeDialogByEscape("viewer");
    assert.deepEqual(await deferPage.evaluate(() => ({
      openDialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id),
      activeId: document.activeElement?.id || "",
    })), { openDialogs: [], activeId: "zoom" });

    // 5. Control: rejection while no other dialog is open opens #manual immediately and Escape returns to #copy-prompt.
    await deferPage.locator("#copy-prompt").focus();
    await deferPage.keyboard.press("Enter");
    await deferPage.waitForFunction(() => window.__clipQueue.length === 1, null, { timeout: 2_000 });
    await settleNextClip("reject");
    assert.deepEqual(await readModalState(), {
      openDialogs: ["manual"],
      activeId: "manual-text",
      activeDialogId: "manual",
      manualText: deferDraft,
      fullSelected: true,
    });
    await closeDialogByEscape("manual");
    assert.equal(await deferPage.evaluate(() => document.activeElement?.id), "copy-prompt");
  } finally {
    await deferCtx.close();
  }

  // Inserting shared-prefix text (e.g. "Risk assessment\n\n") at the left boundary of the tracked reference block
  // via real typing or insertion must keep tracking the catalog-added block without unchecking or duplicating it,
  // preserve inner edits/blank lines/copy/diagram switches, and never adopt or delete user-authored duplicate blocks.
  const refEdgeCtx = await browser.newContext({ offline: true, viewport: { width: 1280, height: 900 } });
  try {
    const edgePage = await refEdgeCtx.newPage();
    edgePage.setDefaultTimeout(4_000);
    edgePage.on("pageerror", (error) => errors.push(error.message));
    edgePage.on("request", (request) => {
      if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
    });
    await edgePage.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (v) => { window.copied = v; } },
      });
    });
    const refHdr = "Reference example from the Locus Draw PUML catalog:\n```plantuml\n";
    await edgePage.goto(`${url}#uml-class`);
    await edgePage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
    const edgeArea = edgePage.locator("#prompt-area");
    const edgeToggle = edgePage.locator("#prompt-include-ref");

    const setCaretAtRefStart = async () => {
      const pos = await edgePage.evaluate((hdr) => {
        const ta = document.getElementById("prompt-area");
        const idx = ta.value.lastIndexOf(hdr);
        if (idx < 0) return -1;
        ta.focus();
        ta.setSelectionRange(idx, idx);
        return idx;
      }, refHdr);
      assert(pos > 0, "Expected tracked reference header in #prompt-area");
      return pos;
    };

    // 1. Real typing and single-shot insertText for shared-prefix inputs and control ("Note for author\n\n").
    for (const [mode, extra, expectedAfterUncheck] of [
      ["insertText", "Risk assessment\n\n", "Instructions\n\nRisk assessment"],
      ["insertText", "Note for author\n\n", "Instructions\n\nNote for author"],
      ["insertText", "Reference data\n\n", "Instructions\n\nReference data"],
      ["insertText", "Reviewer\n", "Instructions\n\nReviewer"],
      ["insertText", "R", "Instructions\n\nR"],
      ["type", "Risk assessment\n\n", "Instructions\n\nRisk assessment\n\n"],
      ["type", "Note for author\n\n", "Instructions\n\nNote for author\n\n"],
    ]) {
      await edgeArea.fill("Instructions");
      if (!await edgeToggle.isChecked()) await edgeToggle.check();
      await setCaretAtRefStart();
      if (mode === "type") await edgePage.keyboard.type(extra);
      else await edgePage.keyboard.insertText(extra);
      const val = await edgeArea.inputValue();
      assert.equal(await edgeToggle.isChecked(), true, `${mode}(${JSON.stringify(extra)}) must stay checked`);
      assert.equal(val.split(refHdr).length - 1, 1, `${mode}(${JSON.stringify(extra)}) must keep 1 reference copy`);
      await edgeToggle.uncheck();
      assert.equal(await edgeArea.inputValue(), expectedAfterUncheck);
      await edgeToggle.check();
      assert.equal((await edgeArea.inputValue()).split(refHdr).length - 1, 1);
    }

    // 2. Preserves inner edits across left-boundary insert, uncheck/re-check, Copy prompt, and diagram switch.
    await edgeArea.fill("Instructions");
    await edgeToggle.check();
    const origVal = await edgeArea.inputValue();
    const editedInner = origVal.replace("class Order {", "class Order {\n  +auditId: UUID");
    assert.notEqual(editedInner, origVal);
    await edgeArea.fill(editedInner);
    assert.equal(await edgeToggle.isChecked(), true);
    await setCaretAtRefStart();
    await edgePage.keyboard.insertText("Risk assessment\n\n");
    assert.equal(await edgeToggle.isChecked(), true);
    const withRiskAndEdit = await edgeArea.inputValue();
    assert(withRiskAndEdit.includes("+auditId: UUID") && withRiskAndEdit.includes("Risk assessment"));
    await edgePage.locator("#copy-prompt").click();
    assert.equal(await edgePage.evaluate(() => window.copied), withRiskAndEdit);
    await edgeToggle.uncheck();
    assert.equal(await edgeArea.inputValue(), "Instructions\n\nRisk assessment");
    await edgeToggle.check();
    assert.equal(await edgeArea.inputValue(), withRiskAndEdit);
    await edgePage.locator('#links a[href="#c4-context"]').click();
    await edgePage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
    await edgePage.locator('#links a[href="#uml-class"]').click();
    await edgePage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
    assert.equal(await edgeToggle.isChecked(), true);
    assert.equal(await edgeArea.inputValue(), withRiskAndEdit);

    // 3. User-authored duplicate pasted before the tracked block is never adopted or deleted;
    // deleting the catalog block while a user duplicate remains auto-unchecks instead of adopting the user's copy.
    await edgeArea.fill("Instructions");
    await edgeToggle.check();
    const singleRefPrompt = await edgeArea.inputValue();
    const refBlock = singleRefPrompt.slice(singleRefPrompt.indexOf(refHdr));
    await setCaretAtRefStart();
    await edgePage.keyboard.insertText(refBlock + "\n\n");
    assert.equal(await edgeToggle.isChecked(), true);
    assert.equal((await edgeArea.inputValue()).split(refHdr).length - 1, 2);
    await edgeToggle.uncheck();
    // Unchecking removes only the catalog-added block, keeping the user-pasted duplicate intact.
    assert.equal(await edgeArea.inputValue(), "Instructions\n\n" + refBlock);
    await edgeToggle.check();
    assert.equal((await edgeArea.inputValue()).split(refHdr).length - 1, 2);
    // Manually deleting the catalog-added second block leaves only the user's copy and auto-unchecks.
    await edgeArea.fill("Instructions\n\n" + refBlock);
    assert.equal(await edgeToggle.isChecked(), false);
    assert.equal(await edgeArea.inputValue(), "Instructions\n\n" + refBlock);

    // Native keyboard Undo/Redo after deleting the catalog-added block restores tracking only on genuine historyUndo,
    // keeps inner edits/newlines/Copy prompt/uncheck/re-check duplicate-free, and never adopts manually re-inserted
    // identical text or user-authored similar blocks.
    const undoKey = process.platform === "darwin" ? "Meta+z" : "Control+z";
    const redoKey = process.platform === "darwin" ? "Meta+Shift+z" : "Control+Shift+z";

    for (const includeLead of [false, true]) {
      await edgeArea.fill("Author intro");
      if (!await edgeToggle.isChecked()) await edgeToggle.check();
      const baseWithRef = await edgeArea.inputValue();
      const editedWithRef = baseWithRef.replace("class Order {", "class Order {\n  +undoId: UUID");
      assert.notEqual(editedWithRef, baseWithRef);
      await edgeArea.fill(editedWithRef);
      assert.equal(await edgeToggle.isChecked(), true);

      await edgePage.evaluate(({ hdr, cutLead }) => {
        const ta = document.getElementById("prompt-area");
        const start = ta.value.indexOf(hdr);
        ta.focus();
        ta.setSelectionRange(cutLead ? Math.max(0, start - 2) : start, ta.value.length);
      }, { hdr: refHdr, cutLead: includeLead });
      await edgePage.keyboard.press("Backspace");
      const deletedVal = await edgeArea.inputValue();
      assert.equal(await edgeToggle.isChecked(), false);
      assert.equal(deletedVal.split(refHdr).length - 1, 0);

      // Undo #1 -> restores exact text (with inner edit) AND tracking checkbox.
      await edgePage.keyboard.press(undoKey);
      assert.equal(await edgeArea.inputValue(), editedWithRef);
      assert.equal(await edgeToggle.isChecked(), true, `Undo #1 (includeLead=${includeLead}) must restore checked state`);

      // Redo -> re-deletes block and unchecks.
      await edgePage.keyboard.press(redoKey);
      assert.equal(await edgeArea.inputValue(), deletedVal);
      assert.equal(await edgeToggle.isChecked(), false);

      // Undo #2 -> restores exact text AND tracking checkbox again.
      await edgePage.keyboard.press(undoKey);
      assert.equal(await edgeArea.inputValue(), editedWithRef);
      assert.equal(await edgeToggle.isChecked(), true, `Undo #2 (includeLead=${includeLead}) must restore checked state`);

      // Copy prompt copies the exact single restored block; uncheck & re-check produce no duplicate and keep inner edit.
      await edgePage.locator("#copy-prompt").click();
      assert.equal(await edgePage.evaluate(() => window.copied), editedWithRef);
      await edgeToggle.uncheck();
      assert.equal(await edgeArea.inputValue(), "Author intro");
      await edgeToggle.check();
      assert.equal(await edgeArea.inputValue(), editedWithRef);
      assert.equal((await edgeArea.inputValue()).split(refHdr).length - 1, 1);
    }

    // Manually re-inserting the EXACT same deleted text (not via Undo) must NOT adopt it as the catalog block.
    await edgeArea.fill("Author intro");
    if (!await edgeToggle.isChecked()) await edgeToggle.check();
    const exactCatalogBlock = (await edgeArea.inputValue()).slice((await edgeArea.inputValue()).indexOf(refHdr));
    await edgePage.evaluate((hdr) => {
      const ta = document.getElementById("prompt-area");
      const start = ta.value.indexOf(hdr);
      ta.focus();
      ta.setSelectionRange(start, ta.value.length);
    }, refHdr);
    await edgePage.keyboard.press("Backspace");
    assert.equal(await edgeToggle.isChecked(), false);
    await edgePage.keyboard.insertText(exactCatalogBlock);
    assert.equal(await edgeToggle.isChecked(), false, "Manual re-insertion of identical text must stay unchecked");

    // User-authored third-party block deleted and undone must stay unchecked (never adopted).
    const userThirdPartyBlock = `${refHdr}@startuml\nclass UserCustom {\n  +id: UUID\n}\n@enduml\n\`\`\``;
    await edgeArea.fill("Author intro\n\n");
    await edgePage.evaluate(() => {
      const ta = document.getElementById("prompt-area");
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    await edgePage.keyboard.insertText(userThirdPartyBlock);
    assert.equal(await edgeToggle.isChecked(), false);
    await edgePage.evaluate((hdr) => {
      const ta = document.getElementById("prompt-area");
      ta.focus();
      ta.setSelectionRange(ta.value.indexOf(hdr), ta.value.length);
    }, refHdr);
    await edgePage.keyboard.press("Backspace");
    await edgePage.keyboard.press(undoKey);
    assert((await edgeArea.inputValue()).includes("class UserCustom"));
    assert.equal(await edgeToggle.isChecked(), false, "Undoing deletion of user-authored block must stay unchecked");

    // Intervening non-undo edit or diagram switch clears single-slot undoRef (no unbounded second history / leak).
    await edgeArea.fill("Author intro");
    await edgeToggle.check();
    await edgePage.evaluate((hdr) => {
      const ta = document.getElementById("prompt-area");
      ta.focus();
      ta.setSelectionRange(ta.value.indexOf(hdr), ta.value.length);
    }, refHdr);
    await edgePage.keyboard.press("Backspace");
    await edgePage.keyboard.type(" extra");
    await edgePage.keyboard.press(undoKey); // undo " extra"
    await edgePage.keyboard.press(undoKey); // restore deleted ref text after intervening edit
    assert.equal(await edgeToggle.isChecked(), false);
    await edgePage.locator('#links a[href="#c4-context"]').click();
    await edgePage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
    await edgePage.locator('#links a[href="#uml-class"]').click();
    await edgePage.waitForFunction(() => document.getElementById("name").textContent === "UML class", null, { timeout: 2_000 });
    assert.equal(await edgeToggle.isChecked(), false);
  } finally {
    await refEdgeCtx.close();
  }

  // Mobile 390x844: first reveal of a closed #directory after selecting an example (direct entry or Back)
  // scrolls only #links to reveal the active item and neighbor without moving window.scrollY or stealing focus
  // from <summary>, preserves manual #links scroll on close/reopen of the same example, handles deferred toggle
  // races with close and mode changes, and keeps start-of-list and desktop behavior intact.
  const mobileDirCtx = await browser.newContext({
    offline: true,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  try {
    const mPage = await mobileDirCtx.newPage();
    mPage.setDefaultTimeout(4_000);
    mPage.on("pageerror", (error) => errors.push(error.message));
    mPage.on("request", (request) => {
      if (/^(file|https?):/.test(request.url()) && !request.url().startsWith(url)) errors.push(request.url());
    });
    const waitFrames = () => mPage.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    const inspectReveal = (expectedSlug, neighborSlug) => mPage.evaluate(({ slug, neighbor }) => {
      const dir = document.getElementById("directory");
      const list = document.getElementById("links");
      const nr = list.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const measureLink = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const top = Math.max(r.top, nr.top, 0);
        const bottom = Math.min(r.bottom, nr.bottom, vh);
        const left = Math.max(r.left, nr.left, 0);
        const right = Math.min(r.right, nr.right, vw);
        const visW = Math.max(0, right - left);
        const visH = Math.max(0, bottom - top);
        const cx = (left + right) / 2;
        const cy = (top + bottom) / 2;
        const hit = visW > 0 && visH > 0 ? document.elementFromPoint(cx, cy) : null;
        return {
          href: el.getAttribute("href"),
          inNav: r.height > 0 && r.top >= nr.top - 0.5 && r.bottom <= nr.bottom + 0.5,
          inNavAndViewport: r.height > 0 && visH >= r.height - 1 && visW > 0,
          hitMatches: Boolean(hit && (hit === el || el.contains(hit))),
        };
      };
      return {
        open: dir.open,
        navScrollTop: Math.round(list.scrollTop),
        windowScrollY: Math.round(window.scrollY),
        activeTag: document.activeElement?.tagName || "",
        current: measureLink(list.querySelector(`a[href="#${slug}"][aria-current="true"]`)),
        neighbor: measureLink(list.querySelector(`a[href="#${neighbor}"]`)),
      };
    }, { slug: expectedSlug, neighbor: neighborSlug });

    const mSummary = mPage.locator("#directory > summary");

    // 1. Direct entry to late example (#wardley) via touch tap + manual scroll preservation on close/reopen.
    await mPage.goto(`${url}#wardley`);
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "Wardley map", null, { timeout: 2_000 });
    assert.equal(await mPage.evaluate(() => document.getElementById("directory").open), false);
    const touchDraft = "Mobile touch draft on Wardley";
    await mPage.locator("#prompt-area").fill(touchDraft);
    await mSummary.scrollIntoViewIfNeeded();
    const scrollYBeforeTap = await mPage.evaluate(() => Math.round(window.scrollY));
    await mSummary.tap();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterTouchOpen = await inspectReveal("wardley", "venn");
    assert.equal(afterTouchOpen.open, true);
    assert.equal(afterTouchOpen.activeTag, "SUMMARY");
    assert.equal(afterTouchOpen.windowScrollY, scrollYBeforeTap);
    assert.equal(afterTouchOpen.current?.inNav, true, "touch direct entry: #wardley must be inside #links");
    assert.equal(afterTouchOpen.current?.inNavAndViewport, true, "touch direct entry: #wardley must be visible in viewport");
    assert.equal(afterTouchOpen.current?.hitMatches, true, "touch direct entry: #wardley must pass hit-test before Tab");
    assert.equal(afterTouchOpen.neighbor?.inNavAndViewport, true, "touch direct entry: neighbor #venn must be visible");
    assert.equal(afterTouchOpen.neighbor?.hitMatches, true, "touch direct entry: neighbor #venn must pass hit-test");
    assert.equal(await mPage.locator("#prompt-area").inputValue(), touchDraft);

    // Manual scroll on same example survives close -> reopen without resetting #links or page scroll.
    const manualScrollTop = await mPage.evaluate(() => {
      const list = document.getElementById("links");
      list.scrollTop = 600;
      return Math.round(list.scrollTop);
    });
    assert.equal(manualScrollTop, 600);
    await mSummary.tap();
    await mPage.locator("#directory:not([open])").waitFor();
    await waitFrames();
    const scrollYBeforeReopen = await mPage.evaluate(() => Math.round(window.scrollY));
    await mSummary.tap();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterSameReopen = await mPage.evaluate(() => ({
      scrollTop: Math.round(document.getElementById("links").scrollTop),
      scrollY: Math.round(window.scrollY),
      activeTag: document.activeElement?.tagName || "",
    }));
    assert.deepEqual(afterSameReopen, { scrollTop: 600, scrollY: scrollYBeforeReopen, activeTag: "SUMMARY" });
    assert.equal(await mPage.locator("#prompt-area").inputValue(), touchDraft);

    // 2. Direct entry to #wardley via keyboard Enter, immediate neighbor tap (#venn), and Back to #wardley.
    await mPage.goto("about:blank");
    await mPage.goto(`${url}#wardley`);
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "Wardley map", null, { timeout: 2_000 });
    const kbDraft = "Mobile keyboard draft on Wardley";
    await mPage.locator("#prompt-area").fill(kbDraft);
    await mSummary.scrollIntoViewIfNeeded();
    await mSummary.focus();
    const scrollYBeforeEnter = await mPage.evaluate(() => Math.round(window.scrollY));
    await mPage.keyboard.press("Enter");
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterKbOpen = await inspectReveal("wardley", "venn");
    assert.equal(afterKbOpen.activeTag, "SUMMARY");
    assert.equal(afterKbOpen.windowScrollY, scrollYBeforeEnter);
    assert.equal(afterKbOpen.current?.inNavAndViewport, true);
    assert.equal(afterKbOpen.current?.hitMatches, true);
    assert.equal(afterKbOpen.neighbor?.inNavAndViewport, true);
    assert.equal(afterKbOpen.neighbor?.hitMatches, true);
    assert.equal(await mPage.locator("#prompt-area").inputValue(), kbDraft);

    // Select neighbor #venn directly, then navigate Back to #wardley while #directory is closed.
    await mPage.locator('#links a[href="#venn"]').tap();
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "Venn diagram", null, { timeout: 2_000 });
    assert.equal(await mPage.evaluate(() => document.getElementById("directory").open), false);
    await mPage.goBack({ timeout: 2_000 });
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "Wardley map", null, { timeout: 2_000 });
    assert.equal(await mPage.evaluate(() => document.getElementById("directory").open), false);
    assert.equal(await mPage.locator("#prompt-area").inputValue(), kbDraft);
    await mSummary.scrollIntoViewIfNeeded();
    const scrollYBeforeBackOpen = await mPage.evaluate(() => Math.round(window.scrollY));
    await mSummary.tap();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterBackOpen = await inspectReveal("wardley", "venn");
    assert.equal(afterBackOpen.activeTag, "SUMMARY");
    assert.equal(afterBackOpen.windowScrollY, scrollYBeforeBackOpen);
    assert.equal(afterBackOpen.current?.inNavAndViewport, true);
    assert.equal(afterBackOpen.current?.hitMatches, true);
    assert.equal(afterBackOpen.neighbor?.inNavAndViewport, true);
    assert.equal(afterBackOpen.neighbor?.hitMatches, true);
    assert.equal(await mPage.locator("#prompt-area").inputValue(), kbDraft);

    // 3. Control: start-of-list (#c4-context) keeps scrollTop = 0 and preserves manual scroll on reopen.
    await mPage.goto("about:blank");
    await mPage.goto(`${url}#c4-context`);
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "C4 context", null, { timeout: 2_000 });
    await mSummary.scrollIntoViewIfNeeded();
    const scrollYBeforeC4 = await mPage.evaluate(() => Math.round(window.scrollY));
    await mSummary.tap();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterC4Open = await inspectReveal("c4-context", "c4-container");
    assert.equal(afterC4Open.navScrollTop, 0);
    assert.equal(afterC4Open.activeTag, "SUMMARY");
    assert.equal(afterC4Open.windowScrollY, scrollYBeforeC4);
    assert.equal(afterC4Open.current?.inNavAndViewport, true);
    assert.equal(afterC4Open.current?.hitMatches, true);
    assert.equal(afterC4Open.neighbor?.inNavAndViewport, true);
    assert.equal(afterC4Open.neighbor?.hitMatches, true);
    await mPage.evaluate(() => { document.getElementById("links").scrollTop = 900; });
    await mSummary.tap();
    await mPage.locator("#directory:not([open])").waitFor();
    await waitFrames();
    await mSummary.tap();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    assert.equal(await mPage.evaluate(() => Math.round(document.getElementById("links").scrollTop)), 900);

    // 4. Deferred toggle race with rapid close and compact -> desktop mode switch preserves reveal semantics.
    await mPage.goto("about:blank");
    await mPage.goto(`${url}#wardley`);
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "Wardley map", null, { timeout: 2_000 });
    await mPage.evaluate(() => {
      const dir = document.getElementById("directory");
      dir.open = true;
      dir.open = false;
    });
    await waitFrames();
    assert.equal(await mPage.evaluate(() => document.getElementById("directory").open), false);
    await mSummary.scrollIntoViewIfNeeded();
    await mSummary.tap();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterRaceOpen = await inspectReveal("wardley", "venn");
    assert.equal(afterRaceOpen.current?.inNavAndViewport, true);
    assert.equal(afterRaceOpen.current?.hitMatches, true);

    // Compact (closed #wardley) -> desktop resize opens #directory with #wardley inside #links,
    // and desktop manual scroll survives close -> reopen.
    await mPage.goto("about:blank");
    await mPage.goto(`${url}#wardley`);
    await mPage.waitForFunction(() => document.getElementById("name").textContent === "Wardley map", null, { timeout: 2_000 });
    await mPage.setViewportSize({ width: 1280, height: 900 });
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    const afterDesktopSwitch = await inspectReveal("wardley", "venn");
    assert.equal(afterDesktopSwitch.current?.inNav, true);
    assert(afterDesktopSwitch.navScrollTop > 0);
    await mPage.evaluate(() => { document.getElementById("links").scrollTop = 200; });
    await mSummary.click();
    await mPage.locator("#directory:not([open])").waitFor();
    await waitFrames();
    await mSummary.click();
    await mPage.locator("#directory[open]").waitFor();
    await waitFrames();
    assert.equal(await mPage.evaluate(() => Math.round(document.getElementById("links").scrollTop)), 200);
  } finally {
    await mobileDirCtx.close();
  }

  assert.deepEqual(errors, []);
});
