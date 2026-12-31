import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertSafeRenderedSvg,
  compileSvgHtmlArtifact,
  toHtmlDocument,
} from "@locus-forge/locus-draw/html";
import { DrawSourceError } from "@locus-forge/locus-draw/source";
import { main } from "../src/cli/main.js";
import { resolvePlantumlBindings } from "../src/plantuml-transfer/companion.js";
import { buildPlantumlHtml, normalizePlantumlSvgForHtml } from "../src/plantuml-transfer/html-svg.js";
import { findPlantuml } from "../src/plantuml-transfer/runner.js";
import { parseSvgDocument } from "../src/plantuml-transfer/svg-document.js";

vi.mock("../src/standalone/node/clientServer.js", () => ({
  startExportClient: async () => ({
    origin: "http://127.0.0.1:1",
    url: "http://127.0.0.1:1/client.html",
    close: async () => {},
  }),
}));
vi.mock("playwright-core", () => ({
  chromium: {
    launch: async () => ({
      close: async () => {},
      newPage: async () => ({
        on() {},
        route: async () => {},
        goto: async () => {},
        waitForFunction: async () => {},
        evaluate: async (callback: any, input: any) => callback(input),
      }),
    }),
  },
}));

const TRANSFER_FIXTURES = join(import.meta.dirname, "fixtures/plantuml-transfer");
const HTML_FIXTURES = join(import.meta.dirname, "fixtures/plantuml-html");

function walkSvgs(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkSvgs(full));
    else if (entry.name.endsWith(".svg")) results.push(full);
  }
  return results.sort();
}

const tempDirs: string[] = [];
async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "puml-html-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("normalizePlantumlSvgForHtml across all fixtures", () => {
  const transferSvgs = walkSvgs(TRANSFER_FIXTURES);
  const htmlSvgs = walkSvgs(HTML_FIXTURES);

  it("normalizes all 28 vector transfer fixtures + all 6 new HTML fixtures through compileSvgHtmlArtifact and assertSafeRenderedSvg, and refuses ditaa.svg with PLANTUML_RASTER", () => {
    expect(transferSvgs).toHaveLength(29);
    expect(htmlSvgs).toHaveLength(6);

    for (const file of [...transferSvgs, ...htmlSvgs]) {
      const rel = relative(join(import.meta.dirname, "fixtures"), file);
      const rawBytes = readFileSync(file);
      if (rel.endsWith("ditaa.svg")) {
        expect(() => normalizePlantumlSvgForHtml(rawBytes)).toThrowError(DrawSourceError);
        try {
          normalizePlantumlSvgForHtml(rawBytes);
        } catch (err) {
          expect((err as DrawSourceError).diagnostics[0]?.code).toBe("PLANTUML_RASTER");
        }
        // Also verify UTF-8 string path rejects ditaa.svg with PLANTUML_RASTER
        try {
          normalizePlantumlSvgForHtml(rawBytes.toString("utf8"));
          throw new Error("Expected PLANTUML_RASTER");
        } catch (err) {
          expect((err as DrawSourceError).diagnostics[0]?.code).toBe("PLANTUML_RASTER");
        }
        continue;
      }

      const rawSvg = rawBytes.toString("utf8");
      const normalized = normalizePlantumlSvgForHtml(rawSvg, { page: 1, theme: "editorial" });
      expect(() => assertSafeRenderedSvg(normalized.svg), rel).not.toThrow();
      expect(normalized.svg, rel).not.toMatch(/<(?:filter|script|style|metadata|mask|foreignObject|a)\b/i);
      expect(normalized.svg, rel).not.toContain('preserveAspectRatio="none"');

      const compiled = compileSvgHtmlArtifact({
        id: "test",
        title: rel,
        theme: "editorial",
        pages: [{
          id: "page-1",
          svg: normalized.svg,
          viewBox: normalized.viewBox,
          minFontSize: normalized.minFontSize,
          bindings: [],
        }],
      });
      expect(compiled.artifact.pages).toHaveLength(1);
      assertSafeRenderedSvg(compiled.artifact.pages[0]!.svg);
      const doc = toHtmlDocument(compiled.artifact, { layout: "split-right" });
      expect(doc).toMatch(/^<!doctype html>/i);
    }
  });

  it("hoists inline url(#...) fills/strokes, strips filters and preserves mixed text/tspan order", () => {
    const synthetic = [
      '<?xml version="1.0"?>',
      '<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" style="width:120px;height:60px;background:#FFFFFF;" viewBox="0 0 120 60">',
      '<defs><linearGradient id="g1"><stop offset="0%" stop-color="#f00"/></linearGradient>',
      '<filter id="f1"><feGaussianBlur stdDeviation="2"/></filter></defs>',
      '<g onclick="alert(1)"><rect x="5" y="5" width="40" height="20" filter="url(#f1)" style="fill:url(#g1);stroke:#181818;filter:url(#f1);background:url(https://evil.test/x)"/>',
      '<text x="10" y="45" font-size="12">hello <tspan font-weight="700">world</tspan>!</text></g>',
      "</svg>",
    ].join("");

    const out = normalizePlantumlSvgForHtml(synthetic, { page: 2, theme: "editorial" });
    assertSafeRenderedSvg(out.svg);
    expect(out.svg).toContain('id="p2-g1"');
    expect(out.svg).toContain('fill="url(#p2-g1)"');
    expect(out.svg).not.toContain("onclick");
    expect(out.svg).not.toContain("filter");
    expect(out.svg).not.toContain("evil.test");
    expect(out.svg).not.toContain("width:120px");
    expect(out.svg).toContain("hello <tspan font-weight=\"700\">world</tspan>!");
  });

  it("keeps editorial paper canvas vs t3-adaptive neutral remapping while freezing dark C4 entity fills/text", () => {
    const c4Svg = readFileSync(join(HTML_FIXTURES, "c4-boundary.svg"), "utf8");

    const editorial = normalizePlantumlSvgForHtml(c4Svg, { page: 1, theme: "editorial" });
    expect(editorial.svg).toContain("background:#FFFFFF");
    expect(editorial.svg).not.toContain("var(--ld-card)");

    const adaptive = normalizePlantumlSvgForHtml(c4Svg, { page: 1, theme: "t3-adaptive" });
    assertSafeRenderedSvg(adaptive.svg);
    // Root background removed
    expect(adaptive.svg).not.toMatch(/<svg[^>]*background:#FFFFFF/i);
    // Dark C4 entity fills (#438DD5, #08427B) and their white #FFFFFF text remain frozen!
    expect(adaptive.svg).toContain('fill="#438DD5"');
    expect(adaptive.svg).toContain('fill="#08427B"');
    expect(adaptive.svg).toContain('fill="#FFFFFF"');
    // Boundary/relation dark neutral strokes & labels (#444444, #666666) adapt to var(--ld-fg)
    expect(adaptive.svg).toContain("var(--ld-fg)");

    // Light neutral diagram (class.svg) remaps #F1F1F1 -> var(--ld-card) and #000000/#181818 -> var(--ld-fg)
    const classAdaptive = normalizePlantumlSvgForHtml(readFileSync(join(HTML_FIXTURES, "class.svg"), "utf8"), {
      page: 1,
      theme: "t3-adaptive",
    });
    assertSafeRenderedSvg(classAdaptive.svg);
    expect(classAdaptive.svg).toContain('fill="var(--ld-card)"');
    expect(classAdaptive.svg).toContain('fill="var(--ld-fg)"');
  });

  it("namespaces IDs per page so multi-page artifacts never collide", () => {
    const gradSvg = readFileSync(join(TRANSFER_FIXTURES, "simplifications/gradient.svg"), "utf8");
    const p1 = normalizePlantumlSvgForHtml(gradSvg, { page: 1 });
    const p2 = normalizePlantumlSvgForHtml(gradSvg, { page: 2 });
    expect(p1.svg).toContain('id="p1-g1j5dghmnm4tz60"');
    expect(p1.svg).toContain('fill="url(#p1-g1j5dghmnm4tz60)"');
    expect(p2.svg).toContain('id="p2-g1j5dghmnm4tz60"');
    expect(p2.svg).toContain('fill="url(#p2-g1j5dghmnm4tz60)"');
  });

  it("tags visual groups with data-locus-object when objectTags are supplied", () => {
    const seqSvg = readFileSync(join(HTML_FIXTURES, "sequence-complex.svg"), "utf8");
    const seqPuml = readFileSync(join(HTML_FIXTURES, "sequence-complex.puml"), "utf8");
    const parsed = parseSvgDocument(seqSvg);
    const resolved = resolvePlantumlBindings(parsed, seqPuml, {
      objects: { web: { summary: "Browser" } },
    });
    const normalized = normalizePlantumlSvgForHtml(seqSvg, {
      page: 1,
      objectTags: resolved.objectTags,
      parsedRoot: parsed,
    });
    const matches = normalized.svg.match(/data-locus-object="node:web"/g) ?? [];
    expect(matches).toHaveLength(3);
  });
});

const hasPlantuml = await findPlantuml().then(() => true, () => false);

describe.runIf(hasPlantuml)("end-to-end browserless PlantUML HTML and LM_* policy", () => {
  it("runs locus-draw-puml html CLI on a .notes.mjs companion with materials without Chromium and refuses existing --out", async () => {
    const dir = await makeTempDir();
    await writeFile(
      join(dir, "orders.puml"),
      readFileSync(join(HTML_FIXTURES, "sequence-complex.puml"), "utf8"),
    );
    await writeFile(join(dir, "runbook.md"), "Check payment gateway retries.\n");
    const notesPath = join(dir, "orders.notes.mjs");
    await writeFile(
      notesPath,
      [
        "export default {",
        '  id: "orders-seq",',
        '  title: "Orders Checkout Sequence",',
        '  plantuml: "./orders.puml",',
        "  objects: {",
        '    web: { summary: "Web SPA", details: "Runs in browser.", materials: ["runbook.md"] },',
        '    api: { summary: "Orders API" },',
        '    pay: { summary: "Payment Service" },',
        "  },",
        "  messages: [",
        '    { id: "charge_1", from: "api", to: "pay", label: "Charge card", occurrence: 1, summary: "First charge" },',
        '    { id: "ok", from: "pay", to: "api", label: "Payment ok", within: "alt accepted", summary: "Approved" },',
        "  ],",
        "};",
      ].join("\n"),
    );

    const outHtml = join(dir, "orders.html");
    const chunks: string[] = [];
    const stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      chunks.push(String(chunk));
      return true;
    });
    const stderrChunks: string[] = [];
    const stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      stderrChunks.push(String(chunk));
      return true;
    });
    try {
      const exitCode = await main(["html", "--source", notesPath, "--out", outHtml]);
      expect(exitCode, stderrChunks.join("")).toBe(0);
      const summary = JSON.parse(chunks.join(""));
      expect(summary).toMatchObject({
        output: outHtml,
        mode: "html",
        pages: 1,
        bindings: 5,
      });

      const html = await readFile(outHtml, "utf8");
      expect(html).toMatch(/^<!doctype html>/i);
      expect(html).toContain("Orders Checkout Sequence");
      expect(html).toContain('data-locus-object="node:web"');
      expect(html).toContain('data-locus-object="edge:charge_1"');
      expect(html).toContain("runbook.md");
      expect(html).toContain("Check payment gateway retries.");

      // Refuses existing output with OUTPUT_EXISTS
      stderrChunks.length = 0;
      const existCode = await main(["html", "--source", notesPath, "--out", outHtml]);
      expect(existCode).toBe(1);
      expect(JSON.parse(stderrChunks.join("")).diagnostics[0].code).toBe("OUTPUT_EXISTS");

      // Refuses --no-js-notes on .mjs companion with COMPANION_JS_DISABLED
      stderrChunks.length = 0;
      const noJsCode = await main(["html", "--source", notesPath, "--out", join(dir, "blocked.html"), "--no-js-notes"]);
      expect(noJsCode).toBe(1);
      expect(JSON.parse(stderrChunks.join("")).diagnostics[0].code).toBe("COMPANION_JS_DISABLED");
    } finally {
      stdoutSpy.mockRestore();
      stderrSpy.mockRestore();
    }
  }, 60000);

  it("exports bare .puml without --notes as zoomable SVG HTML and forbids LM_Details/LM_Sources comments", async () => {
    const dir = await makeTempDir();
    const cleanPuml = join(dir, "clean.puml");
    await writeFile(cleanPuml, "@startuml\nAlice -> Bob : hello\n@enduml\n");
    const result = await buildPlantumlHtml({ sourcePath: cleanPuml });
    expect(result.pages).toBe(1);
    expect(result.bindings).toBe(0);
    expect(result.html).toMatch(/^<!doctype html>/i);

    const dirtyPuml = join(dir, "dirty.puml");
    await writeFile(
      dirtyPuml,
      "@startuml\nAlice -> Bob : hello\n/' LM_Details(Alice)\nOld note.\n'/\n@enduml\n",
    );
    await expect(buildPlantumlHtml({ sourcePath: dirtyPuml })).rejects.toMatchObject({
      diagnostics: [expect.objectContaining({ code: "TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES" })],
    });
  }, 60000);

  it("enforces TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES on build --notes and emits TRANSFER_DEPRECATED_LM_COMMENTS without --notes", async () => {
    const dir = await makeTempDir();
    const dirtyPuml = join(dir, "annotated.puml");
    await writeFile(
      dirtyPuml,
      "@startuml\nrectangle \"API\" as api\n/' LM_Details(api)\nLegacy detail.\n'/\n@enduml\n",
    );
    const notesJson = join(dir, "annotated.notes.json");
    await writeFile(notesJson, JSON.stringify({ objects: { api: { summary: "API" } } }));

    // Mock browser export so we don't need Chromium for this unit/integration test
    const png1x1 = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ).toString("base64");
    vi.stubGlobal("window", {
      __drawTransfer: async ({ page }: { page: any }) => ({
        scene: { type: "excalidraw", version: 2, source: "locus-draw", elements: page.elements, appState: page.appState, files: page.files },
        png: png1x1,
        checks: { rendererVersion: "0.18.1", elements: page.elements.length, pngBytes: 68 },
      }),
    });

    const stdoutChunks: string[] = [];
    const stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdoutChunks.push(String(chunk));
      return true;
    });
    const stderrChunks: string[] = [];
    const stderrSpy = vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      stderrChunks.push(String(chunk));
      return true;
    });

    try {
      // 1. build --notes + LM_Details -> TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES
      const forbiddenCode = await main([
        "build",
        "--source",
        dirtyPuml,
        "--notes",
        notesJson,
        "--out-dir",
        join(dir, "out-forbidden"),
        "--chromium",
        process.execPath,
      ]);
      expect(forbiddenCode).toBe(1);
      expect(JSON.parse(stderrChunks.join("")).diagnostics[0].code).toBe("TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES");

      // 2. build without --notes on LM_Details -> still succeeds AND emits TRANSFER_DEPRECATED_LM_COMMENTS warning
      stdoutChunks.length = 0;
      stderrChunks.length = 0;
      const outDeprecated = join(dir, "out-deprecated");
      const depCode = await main([
        "build",
        "--source",
        dirtyPuml,
        "--out-dir",
        outDeprecated,
        "--chromium",
        process.execPath,
      ]);
      expect(depCode, stderrChunks.join("")).toBe(0);
      const depSummary = JSON.parse(stdoutChunks.join(""));
      expect(depSummary.diagnostics).toContainEqual(
        expect.objectContaining({ code: "TRANSFER_DEPRECATED_LM_COMMENTS", severity: "warning" }),
      );
      const depDetails = JSON.parse(await readFile(join(outDeprecated, "annotated.details.json"), "utf8"));
      expect(depDetails.elements[0]).toMatchObject({ name: "api", details: "Legacy detail." });

      // 3. build --notes on clean .puml -> populates <stem>.details.json from companion notes with zero deprecation warning
      const cleanPuml = join(dir, "clean-build.puml");
      await writeFile(cleanPuml, '@startuml\nrectangle "API" as api\n@enduml\n');
      stdoutChunks.length = 0;
      stderrChunks.length = 0;
      const outNotes = join(dir, "out-notes");
      const notesCode = await main([
        "build",
        "--source",
        cleanPuml,
        "--notes",
        notesJson,
        "--out-dir",
        outNotes,
        "--chromium",
        process.execPath,
      ]);
      expect(notesCode, stderrChunks.join("")).toBe(0);
      const notesSummary = JSON.parse(stdoutChunks.join(""));
      expect(notesSummary.diagnostics.some((d: any) => d.code === "TRANSFER_DEPRECATED_LM_COMMENTS")).toBe(false);
      const notesDetails = JSON.parse(await readFile(join(outNotes, "clean-build.details.json"), "utf8"));
      expect(notesDetails.elements[0]).toMatchObject({ name: "api", details: "API", detailsFormat: "commonmark-v1" });
    } finally {
      vi.unstubAllGlobals();
      stdoutSpy.mockRestore();
      stderrSpy.mockRestore();
    }
  }, 60000);
});
