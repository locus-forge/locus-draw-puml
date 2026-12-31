import { basename } from "node:path";
import { DrawSourceError, type SourceDiagnostic } from "@locus-forge/locus-draw/source";
import {
  loadCompanionNotes,
  resolveAllCompanionMaterials,
  type CompanionNotesInput,
} from "../../plantuml-transfer/companion.js";
import {
  DETAILS_FORMAT,
  confirmDetails,
  detailsOf,
  type DetailsBinding,
  type DetailsEntry,
} from "../../plantuml-transfer/details.js";
import { hasLmCommentRecords } from "../../plantuml-transfer/html-svg.js";
import { convertPlantumlSvg, renderPlantumlPages, type TransferPage } from "../../plantuml-transfer/index.js";
import { namedObjects, placeOnGrid, resolve as resolveNamedObject } from "../../plantuml-transfer/placement.js";
import { detailsCallFailure, recordsByPage, scanDrawRecords, type DrawRecordScan } from "../../plantuml-transfer/records.js";
import { publish } from "./publish.js";
import { checkBrowserOptions, withExportPage, type BrowserOptions } from "./exportSession.js";

/** Read a PNG's pixel size from its IHDR chunk. */
const pngSize = (bytes: Buffer) => ({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) });

function companionDetailsForPage(
  page: TransferPage,
  companion: CompanionNotesInput,
  { pageNumber, scene, notesFilePath, allowUnbound }: {
    pageNumber: number;
    scene: string;
    notesFilePath: string;
    allowUnbound: boolean;
  },
): { binding?: DetailsBinding; matchedKeys: Set<string>; availableNames: string[] } {
  const objects = namedObjects(page.elements);
  const availableNames = objects.map((item) => item.name);
  const matchedKeys = new Set<string>();
  const objectEntries = Object.entries(companion.objects ?? {});
  if (objectEntries.length === 0) {
    return { matchedKeys, availableNames };
  }
  const elements: DetailsEntry[] = [];
  const origins = [];
  const seenNames = new Map<string, string>();
  for (const [aliasKey, note] of objectEntries) {
    const found = resolveNamedObject(objects, aliasKey);
    if (found.length > 1) {
      throw new DrawSourceError([{
        code: "PUML_AMBIGUOUS_OBJECT_ALIAS",
        path: `/notes/objects/${aliasKey}`,
        severity: "error",
        sourcePath: notesFilePath,
        message: `Object alias "${aliasKey}" matches ${found.length} elements on page ${pageNumber} (${found.map((item) => item.name).join(", ")}); use the full qualified name.`,
      }]);
    }
    if (found.length === 0) {
      if (allowUnbound) continue;
      throw new DrawSourceError([{
        code: "PUML_UNBOUND_OBJECT",
        path: `/notes/objects/${aliasKey}`,
        severity: "error",
        sourcePath: notesFilePath,
        message: `Object "${aliasKey}" was not found on page ${pageNumber}. Available named objects: ${availableNames.join(", ") || "none"}.`,
      }]);
    }
    const matched = found[0]!;
    const priorKey = seenNames.get(matched.name);
    if (priorKey !== undefined) {
      throw new DrawSourceError([{
        code: "PUML_AMBIGUOUS_OBJECT_ALIAS",
        path: `/notes/objects/${aliasKey}`,
        severity: "error",
        sourcePath: notesFilePath,
        message: `Object keys "${priorKey}" and "${aliasKey}" both resolve to "${matched.name}" on page ${pageNumber}.`,
      }]);
    }
    seenNames.set(matched.name, aliasKey);
    matchedKeys.add(aliasKey);
    const target = matched.target ?? matched.elements[0]!;
    const detailText = note.details ?? note.summary;
    const entry: DetailsEntry = {
      name: matched.name,
      kind: matched.kind,
      sceneId: target.id,
      ...(detailText !== undefined ? { details: detailText, detailsFormat: note.detailsFormat ?? DETAILS_FORMAT } : {}),
      ...(note.sources && note.sources.length > 0 ? { sources: [...note.sources] } : {}),
    };
    elements.push(entry);
    origins.push({ sourcePath: notesFilePath, line: 1 });
  }
  if (elements.length === 0) {
    return { matchedKeys, availableNames };
  }
  return {
    binding: {
      report: { version: 1, page: pageNumber, scene, elements },
      origins,
    },
    matchedKeys,
    availableNames,
  };
}

/**
 * `locus-draw-puml build` in the transfer mode: run the installed PlantUML, turn
 * every page's SVG into an editable scene, and export each scene's PNG from
 * the prebuilt export page after official `restore`.
 *
 * `'draw:` records in the source move named elements on each page's grid
 * before the browser step; a page without records is transferred unchanged.
 * Optional `--notes` attaches companion `.notes.mjs`/`.notes.json` objects to
 * `<stem>.details.json` (forbidding `LM_Details`/`LM_Sources` comments in `.puml`).
 * Without `--notes`, legacy `LM_Details`/`LM_Sources` comments continue to work
 * with a `TRANSFER_DEPRECATED_LM_COMMENTS` warning.
 */
export async function transferBuild(
  sourcePath: string,
  destination: string,
  { style, plantumlPath, chromiumPath, timeoutMs = 60000, svg, notesPath, allowJsNotes }:
    BrowserOptions & {
      plantumlPath?: string;
      style?: "default" | "handwritten";
      svg?: boolean;
      notesPath?: string;
      allowJsNotes?: boolean;
    },
): Promise<number> {
  let companionNotes: CompanionNotesInput | undefined;
  let loadedNotesPath: string | undefined;
  if (notesPath !== undefined) {
    const loaded = await loadCompanionNotes(notesPath, { allowJsNotes });
    companionNotes = await resolveAllCompanionMaterials(loaded.notes, {
      inlineMaterials: true,
      baseDir: loaded.baseDir,
    });
    loadedNotesPath = loaded.filePath;
  }

  const browser = { chromiumPath, timeoutMs };
  await checkBrowserOptions(browser);
  let scan: DrawRecordScan | undefined;
  const rendered = await renderPlantumlPages(sourcePath, {
    plantumlPath,
    timeoutMs: browser.timeoutMs,
    // A malformed details record (or forbidden LM_* comments alongside --notes) stops the build before PlantUML.
    inspect: ({ text, origins }) => {
      scan = scanDrawRecords(text, origins);
      if (companionNotes && hasLmCommentRecords(scan)) {
        const firstDetails = scan.found.find((entry) => "details" in entry.record);
        const origin = firstDetails && "details" in firstDetails.record
          ? firstDetails.record.details.origin
          : scan.forms[0]
            ? { sourcePath: scan.forms[0].sourcePath ?? sourcePath, line: scan.forms[0].line ?? 1 }
            : scan.rawDetails[0]?.origin;
        throw new DrawSourceError([{
          code: "TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES",
          path: "/source",
          severity: "error",
          message: "LM_Details and LM_Sources comments in .puml sources cannot be combined with --notes. Keep the .puml clean and move notes into the companion file.",
          ...(origin ? { sourcePath: origin.sourcePath, line: origin.line, column: 1 } : {}),
        }]);
      }
      if (scan.forms.length) throw new DrawSourceError(scan.forms);
    },
  }).catch((error: unknown) => {
    throw detailsCallFailure(error, scan);
  });

  // A successful render always calls inspect on the expanded input.
  const records = recordsByPage(scan!, rendered.pages.length);
  const deprecationDiagnostics: SourceDiagnostic[] = [];
  if (!companionNotes) {
    const firstDetails = scan!.found.find((entry) => "details" in entry.record);
    if (firstDetails && "details" in firstDetails.record) {
      const origin = firstDetails.record.details.origin;
      deprecationDiagnostics.push({
        code: "TRANSFER_DEPRECATED_LM_COMMENTS",
        path: "/source",
        severity: "warning",
        message: "LM_Details and LM_Sources comments in .puml sources are deprecated; move notes to a companion .notes.mjs or .notes.json file and pass --notes (or use locus-draw-puml html).",
        ...(origin ? { sourcePath: origin.sourcePath, line: origin.line, column: 1 } : {}),
      });
    }
  }

  const allMatchedCompanionKeys = new Set<string>();
  const allAvailableNames = new Set<string>();
  const transfers = rendered.pages.map(({ page, file, svg: pageSvg }) => {
    const name = basename(file, ".svg");
    const scene = `${name}.excalidraw`;
    const placed = placeOnGrid(convertPlantumlSvg(pageSvg, { page, style }), records.get(page), { pageNumber: page, scene });
    let details: DetailsBinding | undefined;
    if (companionNotes && loadedNotesPath) {
      const bound = companionDetailsForPage(placed.page, companionNotes, {
        pageNumber: page,
        scene,
        notesFilePath: loadedNotesPath,
        allowUnbound: rendered.pages.length > 1,
      });
      details = bound.binding;
      for (const k of bound.matchedKeys) allMatchedCompanionKeys.add(k);
      for (const n of bound.availableNames) allAvailableNames.add(n);
    } else {
      details = detailsOf(placed.page, records.get(page)?.details, { pageNumber: page, scene });
    }
    return { page, name, transfer: placed.page, grid: placed.grid, details, placementDiagnostics: placed.diagnostics };
  });

  if (companionNotes && rendered.pages.length > 1) {
    for (const key of Object.keys(companionNotes.objects ?? {})) {
      if (!allMatchedCompanionKeys.has(key)) {
        throw new DrawSourceError([{
          code: "PUML_UNBOUND_OBJECT",
          path: `/notes/objects/${key}`,
          severity: "error",
          sourcePath: loadedNotesPath,
          message: `Object "${key}" was not found on any page. Available named objects: ${[...allAvailableNames].join(", ") || "none"}.`,
        }]);
      }
    }
  }

  const exported = await withExportPage({ ...browser, entry: "__drawTransfer" }, async (call) => {
    const results = [];
    for (const item of transfers) results.push(await call({ page: item.transfer, svg }));
    return results;
  });

  const diagnostics = [
    ...rendered.diagnostics,
    ...deprecationDiagnostics,
    ...transfers.flatMap((item) => [...item.transfer.diagnostics, ...item.placementDiagnostics]),
  ];
  const pages = transfers.map((item, index) => {
    const renderedPage = exported[index];
    const png = Buffer.from(renderedPage.png, "base64");
    const svgFile = renderedPage.svg === undefined ? undefined : { name: `${item.name}.svg`, content: renderedPage.svg };
    if (item.details) confirmDetails(item.details, renderedPage.scene);
    return {
      png, svgFile, scene: renderedPage.scene, grid: item.grid, details: item.details?.report,
      checks: {
        page: item.page,
        diagramType: item.transfer.diagramType,
        scene: `${item.name}.excalidraw`,
        png: `${item.name}.png`,
        ...(svgFile ? { svg: svgFile.name } : {}),
        grid: `${item.name}.grid.json`,
        ...(item.details ? { details: `${item.name}.details.json`, detailsElements: item.details.report.elements.length } : {}),
        elements: renderedPage.checks.elements,
        pngBytes: png.length,
        ...pngSize(png),
        ...item.transfer.stats,
      },
    };
  });
  const checks = {
    mode: "transfer",
    plantumlVersion: rendered.plantuml.version,
    rendererVersion: exported[0].checks.rendererVersion,
    officialScene: true,
    officialRestore: true,
    pages: pages.map((page) => page.checks),
  };
  await publish(destination, [
    ...pages.flatMap((page): Array<readonly [string, string | Buffer]> => [
      [page.checks.scene, JSON.stringify(page.scene, null, 2) + "\n"], [page.checks.png, page.png],
      ...(page.svgFile ? [[page.svgFile.name, page.svgFile.content] as const] : []),
      [page.checks.grid, JSON.stringify(page.grid, null, 2) + "\n"],
      ...(page.checks.details ? [[page.checks.details, JSON.stringify(page.details, null, 2) + "\n"] as const] : []),
    ]),
    ["diagnostics.json", JSON.stringify({ diagnostics, checks }, null, 2) + "\n"],
  ]);
  process.stdout.write(JSON.stringify({
    output: destination,
    mode: checks.mode,
    plantumlVersion: checks.plantumlVersion,
    rendererVersion: checks.rendererVersion,
    pages: pages.map(({ checks: page }) => ({
      page: page.page, scene: page.scene, png: page.png, grid: page.grid,
      ...(page.svg ? { svg: page.svg } : {}), ...(page.details ? { details: page.details } : {}),
    })),
    diagnostics,
  }) + "\n");
  return 0;
}
