import {
  buildPlantumlHtml, convertPlantumlSvg, normalizePlantumlSvgForHtml, renderPlantumlPages,
  type BuildPlantumlHtmlResult, type NormalizedPlantumlSvg, type TransferPage,
} from "@locus-forge/locus-draw-puml-transfer";
import {
  loadCompanionNotes, resolveCompanionMaterials, resolvePlantumlBindings, scanPlantumlBlocks, validateCompanionNotes,
  type CompanionNotesInput, type ResolvedPlantumlBindings,
} from "@locus-forge/locus-draw-puml-transfer/bindings";
import {
  locatePlantumlDiagnostics, parsePlantumlSource, printPlantumlSource, printPlantumlPreview,
  type PlantumlSourceResult, type LocatedSourceDiagnostic,
} from "@locus-forge/locus-draw-puml-transfer/source";

const parsed: PlantumlSourceResult = parsePlantumlSource("", { sourcePath: "legacy.puml" });
const text: string = printPlantumlSource(parsed.source);
const preview: string = printPlantumlPreview(parsed.source);
const messages: LocatedSourceDiagnostic[] = locatePlantumlDiagnostics(parsed.diagnostics, parsed.locations, "legacy.puml");
const pages: TransferPage[] = (await renderPlantumlPages("server.puml")).pages.map(item => convertPlantumlSvg(item.svg));
const validated: CompanionNotesInput = validateCompanionNotes({ id: "sample", objects: {} });
const scanned = scanPlantumlBlocks("@startuml\nA -> B\n@enduml");
const norm: NormalizedPlantumlSvg = normalizePlantumlSvgForHtml("<svg viewBox=\"0 0 10 10\"></svg>");
const htmlBuilder: (opts: { sourcePath: string }) => Promise<BuildPlantumlHtmlResult> = buildPlantumlHtml;
void [text, preview, messages, pages, validated, scanned, norm, htmlBuilder, loadCompanionNotes, resolveCompanionMaterials, resolvePlantumlBindings];
export type _CheckBindingType = ResolvedPlantumlBindings;
