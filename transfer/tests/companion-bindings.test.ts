import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DrawSourceError } from "@locus-forge/locus-draw/source";
import {
  loadCompanionNotes,
  resolveCompanionMaterials,
  resolvePlantumlBindings,
  scanPlantumlBlocks,
  validateCompanionNotes,
  type CompanionNotesInput,
} from "../src/plantuml-transfer/companion.js";
import { parseSvgDocument } from "../src/plantuml-transfer/svg-document.js";

const HTML_FIXTURES = join(import.meta.dirname, "fixtures/plantuml-html");
const TRANSFER_FIXTURES = join(import.meta.dirname, "fixtures/plantuml-transfer");

const loadFixture = (dir: string, name: string) => readFileSync(join(dir, name), "utf8");

const tempDirs: string[] = [];
async function makeTempDir(): Promise<string> {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "puml-companion-test-")));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function expectErrorCode(fn: () => unknown, code: string): DrawSourceError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DrawSourceError);
    expect((error as DrawSourceError).diagnostics[0]?.code).toBe(code);
    return error as DrawSourceError;
  }
  throw new Error(`Expected DrawSourceError(${code}) but succeeded.`);
}

async function expectAsyncErrorCode(fn: () => Promise<unknown>, code: string): Promise<DrawSourceError> {
  try {
    await fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DrawSourceError);
    expect((error as DrawSourceError).diagnostics[0]?.code).toBe(code);
    return error as DrawSourceError;
  }
  throw new Error(`Expected DrawSourceError(${code}) but resolved.`);
}

describe("companion notes schema loading and validation", () => {
  it("loads .mjs, .js, and .json companions, resolves plantuml string and URL paths, and busts module cache", async () => {
    const dir = await makeTempDir();
    const mjsPath = join(dir, "orders.notes.mjs");
    const jsonPath = join(dir, "orders.notes.json");

    await writeFile(
      mjsPath,
      [
        "export default {",
        '  id: "orders",',
        '  title: "Orders Flow",',
        '  plantuml: new URL("./orders.puml", import.meta.url),',
        '  objects: { web: { summary: "v1" } },',
        "};",
      ].join("\n"),
    );
    const loaded1 = await loadCompanionNotes(mjsPath);
    expect(loaded1.notes.id).toBe("orders");
    expect(loaded1.plantumlPath).toBe(join(dir, "orders.puml"));
    expect(loaded1.notes.objects?.web?.summary).toBe("v1");

    // Rewrite module and confirm cache busting via mtimeMs
    await new Promise((r) => setTimeout(r, 20));
    await writeFile(
      mjsPath,
      [
        "export default {",
        '  id: "orders",',
        '  plantuml: "./orders.puml",',
        '  objects: { web: { summary: "v2" } },',
        "};",
      ].join("\n"),
    );
    const loaded2 = await loadCompanionNotes(mjsPath);
    expect(loaded2.notes.objects?.web?.summary).toBe("v2");

    await writeFile(
      jsonPath,
      JSON.stringify({
        id: "orders-json",
        plantuml: "./orders.puml",
        objects: { api: { details: "**Handles** orders." } },
      }),
    );
    const loadedJson = await loadCompanionNotes(jsonPath, { allowJsNotes: false });
    expect(loadedJson.notes.id).toBe("orders-json");
    expect(loadedJson.plantumlPath).toBe(join(dir, "orders.puml"));
  });

  it("refuses .mjs and .js companions with COMPANION_JS_DISABLED when allowJsNotes is false", async () => {
    const dir = await makeTempDir();
    const mjsPath = join(dir, "notes.mjs");
    await writeFile(mjsPath, "export default { objects: {} };\n");
    await expectAsyncErrorCode(() => loadCompanionNotes(mjsPath, { allowJsNotes: false }), "COMPANION_JS_DISABLED");
  });

  it("strictly validates plain-data schema and rejects functions, invalid occurrence, missing fields, duplicate IDs, and null bytes", () => {
    expectErrorCode(() => validateCompanionNotes(() => ({})), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ objects: { a: { summary: (() => "x") as unknown as string } } }), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ plantuml: "foo\0.puml" }), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ objects: { a: { sources: [123 as unknown as string] } } }), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ messages: [{ id: "m1", from: "a", to: "b", occurrence: 0 }] }), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ messages: [{ id: "m1", from: "a", to: "b", occurrence: 1.5 }] }), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ messages: [{ id: "", from: "a", to: "b" }] }), "COMPANION_INVALID");
    expectErrorCode(() => validateCompanionNotes({ messages: [{ id: "m1", from: "", to: "b" }] }), "COMPANION_INVALID");
    expectErrorCode(
      () =>
        validateCompanionNotes({
          messages: [{ id: "dup", from: "a", to: "b" }],
          relations: [{ id: "dup", from: "b", to: "c" }],
        }),
      "COMPANION_INVALID",
    );
  });
});

describe("companion materials resolution", () => {
  it("inlines relative markdown files when inlineMaterials is true and preserves raw paths when false", async () => {
    const dir = await makeTempDir();
    await mkdir(join(dir, "docs"), { recursive: true });
    await writeFile(join(dir, "docs/runbook.md"), "Restart worker if queue stalls.\n");

    const note = {
      details: "Primary service details.",
      materials: ["docs/runbook.md"],
    };

    const preserved = await resolveCompanionMaterials(note, { inlineMaterials: false, baseDir: dir });
    expect(preserved).toBe(note);
    expect(preserved.materials).toEqual(["docs/runbook.md"]);

    const inlined = await resolveCompanionMaterials(note, { inlineMaterials: true, baseDir: dir });
    expect(inlined.details).toBe("Primary service details.\n\n### runbook.md\n\nRestart worker if queue stalls.");
    expect(inlined.detailsFormat).toBe("commonmark-v1");
  });

  it("rejects path traversal, escaping symlinks, and missing materials", async () => {
    const root = await makeTempDir();
    const baseDir = join(root, "notes-dir");
    await mkdir(baseDir, { recursive: true });
    const outsideFile = join(root, "secret.md");
    await writeFile(outsideFile, "TOP SECRET\n");
    await symlink(outsideFile, join(baseDir, "escape.md"));

    await expectAsyncErrorCode(
      () => resolveCompanionMaterials({ materials: ["../secret.md"] }, { inlineMaterials: true, baseDir }),
      "COMPANION_MATERIAL_OUTSIDE_ROOT",
    );
    await expectAsyncErrorCode(
      () => resolveCompanionMaterials({ materials: [outsideFile] }, { inlineMaterials: true, baseDir }),
      "COMPANION_MATERIAL_OUTSIDE_ROOT",
    );
    await expectAsyncErrorCode(
      () => resolveCompanionMaterials({ materials: ["escape.md"] }, { inlineMaterials: true, baseDir }),
      "COMPANION_MATERIAL_OUTSIDE_ROOT",
    );
    await expectAsyncErrorCode(
      () => resolveCompanionMaterials({ materials: ["missing.md"] }, { inlineMaterials: true, baseDir }),
      "COMPANION_MATERIAL_MISSING",
    );
  });
});

describe("PlantUML block scanner and SVG binding resolver", () => {
  it("merges sequence participant head/tail/lifeline, tags all 3 visual groups, excludes lifeline from hit.boxes, strips autonumber, and resolves within/occurrence/boundary arrows", () => {
    const svgText = loadFixture(HTML_FIXTURES, "sequence-complex.svg");
    const pumlText = loadFixture(HTML_FIXTURES, "sequence-complex.puml");
    const svgNode = parseSvgDocument(svgText);

    const scanned = scanPlantumlBlocks(pumlText);
    expect(scanned.length).toBe(9);
    expect(scanned[3]!.blocks).toEqual(["alt accepted"]);
    expect(scanned[4]!.blocks).toEqual(["alt accepted", "loop retry notify"]);
    expect(scanned[5]!.blockPath).toEqual(["alt accepted", "else declined"]);

    const companion: CompanionNotesInput = {
      objects: {
        web: { summary: "Browser SPA" },
        api: { summary: "Orders backend" },
        pay: { summary: "Payment gateway" },
      },
      messages: [
        { id: "submit", from: "[", to: "web", label: "Submit order", summary: "User submits checkout" },
        { id: "create", from: "web", to: "api", label: "Create order", summary: "Creates pending order" },
        { id: "charge_first", from: "api", to: "pay", label: "Charge card", occurrence: 1, summary: "Initial attempt" },
        { id: "charge_second", from: "api", to: "pay", label: "Charge card", occurrence: 2, summary: "Retry attempt" },
        { id: "ok_reply", from: "pay", to: "api", label: "Payment ok", within: "alt accepted", summary: "Payment approved" },
        { id: "notify_ok", from: "api", to: "web", label: "Order confirmed", within: ["alt accepted", "loop retry notify"], summary: "Confirmed" },
        { id: "fail_reply", from: "pay", to: "api", label: "Payment failed", within: ["alt accepted", "else declined"], summary: "Declined" },
        { id: "notify_fail", from: "api", to: "web", label: "Order rejected", within: "else declined", summary: "Rejected" },
        { id: "final", from: "api", to: "web", label: "Final status", summary: "Reverse arrow web <- api" },
      ],
    };

    const resolved = resolvePlantumlBindings(svgNode, pumlText, companion);
    expect(resolved.diagramType).toBe("SEQUENCE");
    expect(resolved.bindings).toHaveLength(12);

    // Sequence participant merges 3 visual <g> groups (head, tail, lifeline), but hit.boxes only has head + tail!
    const webBinding = resolved.bindings.find((b) => b.target.kind === "node" && b.target.id === "web")!;
    expect(webBinding.hit.kind).toBe("boxes");
    if (webBinding.hit.kind === "boxes") {
      expect(webBinding.hit.boxes).toHaveLength(2);
      // Both boxes are compact ~30px head/tail boxes, NOT the ~361px tall lifeline
      expect(webBinding.hit.boxes.every((box) => box[3] < 45)).toBe(true);
    }
    const webTaggedGroups = [...resolved.objectTags.entries()].filter(([, tag]) => tag === "node:web");
    expect(webTaggedGroups).toHaveLength(3);
    expect(webTaggedGroups.map(([g]) => g.attributes.class).sort()).toEqual([
      "participant participant-head",
      "participant participant-tail",
      "participant-lifeline",
    ]);

    // Boundary message `[-> web` has no stale endpoint warning because endpoints are only set when both ends are bound nodes
    const submitBinding = resolved.bindings.find((b) => b.target.id === "submit")!;
    expect(submitBinding.endpoints).toBeUndefined();
    expect(submitBinding.hit.kind).toBe("path");

    // Regular message between bound nodes sets endpoints
    const createBinding = resolved.bindings.find((b) => b.target.id === "create")!;
    expect(createBinding.endpoints).toEqual({ from: "node:web", to: "node:api" });

    // Distinct occurrence matches bind to different SVG <g class="message"> nodes
    const charge1Node = [...resolved.objectTags.entries()].find(([, t]) => t === "edge:charge_first")?.[0];
    const charge2Node = [...resolved.objectTags.entries()].find(([, t]) => t === "edge:charge_second")?.[0];
    expect(charge1Node?.attributes.id).toBe("msg3");
    expect(charge2Node?.attributes.id).toBe("msg8");

    // Verify `within: "alt accepted"` does NOT match a message inside `else declined`
    expectErrorCode(
      () =>
        resolvePlantumlBindings(svgNode, pumlText, {
          messages: [{ id: "wrong_branch", from: "pay", to: "api", label: "Payment failed", within: "alt accepted" }],
        }),
      "PUML_UNBOUND_MESSAGE",
    );

    // Ambiguous duplicate message without occurrence/within throws PUML_AMBIGUOUS_MESSAGE
    expectErrorCode(
      () =>
        resolvePlantumlBindings(svgNode, pumlText, {
          messages: [{ id: "ambig", from: "api", to: "pay", label: "Charge card" }],
        }),
      "PUML_AMBIGUOUS_MESSAGE",
    );
  });

  it("resolves dot-qualified aliases, C4 multiline [Tech] labels, and auto-collects https:// links into sources", () => {
    const svgText = loadFixture(HTML_FIXTURES, "c4-boundary.svg");
    const pumlText = loadFixture(HTML_FIXTURES, "c4-boundary.puml");
    const svgNode = parseSvgDocument(svgText);

    const resolved = resolvePlantumlBindings(svgNode, pumlText, {
      objects: {
        library_loans: { summary: "Boundary" },
        reader_web: { summary: "Web SPA", sources: ["src/web/index.ts", "https://example.com/reader-web"] },
        "library_loans.loan_api": { summary: "Loan API" },
      },
      relations: [
        { id: "req_first_line", from: "reader_web", to: "loan_api", label: "Requests loan", summary: "Matches first line" },
        { id: "db_full_label", from: "loan_api", to: "loan_db", label: "Reads and writes\n[SQL]", summary: "Matches full multiline" },
      ],
    });

    const area = resolved.bindings.find((b) => b.target.id === "library_loans")!;
    expect(area.target.kind).toBe("area");

    const webBinding = resolved.bindings.find((b) => b.target.id === "reader_web")!;
    expect(webBinding.parentId).toBe("area:library_loans");
    expect(webBinding.title).toBe("Reader Web");

    // Deduplicated auto-collected https:// link on reader_web
    const webDetail = resolved.details.find((d) => d.target.id === "reader_web")!;
    expect(webDetail.sources).toEqual(["src/web/index.ts", "https://example.com/reader-web"]);

    // When reader_web has no explicit sources, the https:// link is still auto-appended
    const autoLinkOnly = resolvePlantumlBindings(svgNode, pumlText, {
      objects: { reader_web: { summary: "Web SPA" } },
    });
    expect(autoLinkOnly.details[0]!.sources).toEqual(["https://example.com/reader-web"]);

    // Unbound object lists available named objects
    const err = expectErrorCode(
      () => resolvePlantumlBindings(svgNode, pumlText, { objects: { nonexistent: { summary: "x" } } }),
      "PUML_UNBOUND_OBJECT",
    );
    expect(err.diagnostics[0]!.message).toContain("library_loans.reader_web");
  });

  it("throws PUML_AMBIGUOUS_OBJECT_ALIAS when two namespaces share a suffix", () => {
    const svg = parseSvgDocument([
      '<svg xmlns="http://www.w3.org/2000/svg" data-diagram-type="DESCRIPTION" viewBox="0 0 200 100">',
      '<g class="entity" data-qualified-name="ns1.api" id="ent1"><rect x="10" y="10" width="50" height="30"/></g>',
      '<g class="entity" data-qualified-name="ns2.api" id="ent2"><rect x="100" y="10" width="50" height="30"/></g>',
      "</svg>",
    ].join(""));

    const err = expectErrorCode(
      () => resolvePlantumlBindings(svg, "", { objects: { api: { summary: "ambiguous" } } }),
      "PUML_AMBIGUOUS_OBJECT_ALIAS",
    );
    expect(err.diagnostics[0]!.message).toContain("ns1.api");
    expect(err.diagnostics[0]!.message).toContain("ns2.api");
  });

  it("resolves Class reverse inheritance, State transitions, Deployment clusters, and scaled Graphviz @startdot", () => {
    const classResolved = resolvePlantumlBindings(
      parseSvgDocument(loadFixture(HTML_FIXTURES, "class.svg")),
      loadFixture(HTML_FIXTURES, "class.puml"),
      {
        objects: { Order: { summary: "Base order" }, ExpressOrder: { summary: "Priority order" }, LineItem: { summary: "Item" } },
        relations: [
          { id: "extends_order", from: "ExpressOrder", to: "Order", summary: "Subclass inheritance" },
          { id: "has_items", from: "Order", to: "LineItem", label: "contains", summary: "Composition" },
        ],
      },
    );
    expect(classResolved.bindings).toHaveLength(5);

    const stateResolved = resolvePlantumlBindings(
      parseSvgDocument(loadFixture(HTML_FIXTURES, "state.svg")),
      loadFixture(HTML_FIXTURES, "state.puml"),
      {
        objects: { Draft: { summary: "Initial" }, Pending: { summary: "Awaiting review" } },
        relations: [{ id: "submit_tx", from: "Draft", to: "Pending", label: "submit" }],
      },
    );
    expect(stateResolved.bindings).toHaveLength(3);

    const deployResolved = resolvePlantumlBindings(
      parseSvgDocument(loadFixture(HTML_FIXTURES, "deployment.svg")),
      loadFixture(HTML_FIXTURES, "deployment.puml"),
      {
        objects: { ui: { summary: "Frontend" }, api: { summary: "Backend" }, db: { summary: "Store" } },
        relations: [{ id: "ui_api", from: "ui", to: "api", label: "HTTPS" }],
      },
    );
    expect(deployResolved.bindings).toHaveLength(4);

    const dotResolved = resolvePlantumlBindings(
      parseSvgDocument(loadFixture(TRANSFER_FIXTURES, "graphviz/scaled.svg")),
      loadFixture(TRANSFER_FIXTURES, "graphviz/scaled.puml"),
      {
        objects: { a: { summary: "Node A" }, b: { summary: "Node B" } },
        relations: [{ id: "a_to_b", from: "a", to: "b" }],
      },
    );
    expect(dotResolved.diagramType).toBe("GRAPHVIZ");
    const nodeA = dotResolved.bindings.find((b) => b.target.id === "a")!;
    expect(nodeA.hit.kind).toBe("boxes");
    if (nodeA.hit.kind === "boxes") {
      // Scaled Graphviz viewBox is 0 0 38 72; transformed coordinates must sit inside viewBox (positive Y, not raw -90!)
      const [x, y, w, h] = nodeA.hit.boxes[0]!;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + h).toBeLessThanOrEqual(73);
      expect(w).toBeGreaterThan(0);
    }
  });

  it("refuses ACTIVITY diagrams with companion targets using PUML_ACTIVITY_TARGETS_UNSUPPORTED", () => {
    const activitySvg = parseSvgDocument(loadFixture(HTML_FIXTURES, "activity.svg"));
    const activityPuml = loadFixture(HTML_FIXTURES, "activity.puml");

    const err = expectErrorCode(
      () => resolvePlantumlBindings(activitySvg, activityPuml, { objects: { step1: { summary: "nope" } } }),
      "PUML_ACTIVITY_TARGETS_UNSUPPORTED",
    );
    expect(err.diagnostics[0]!.message).toContain("Sequence");
    expect(err.diagnostics[0]!.message).toContain("C4");
    expect(err.diagnostics[0]!.message).toContain("@startdot");

    // Empty companion targets on ACTIVITY succeeds (zoomable SVG without clickable targets)
    const empty = resolvePlantumlBindings(activitySvg, activityPuml, {});
    expect(empty.bindings).toEqual([]);
  });
});
