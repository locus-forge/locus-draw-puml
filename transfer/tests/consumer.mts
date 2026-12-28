import {
  convertPlantumlSvg, renderPlantumlPages, type TransferPage,
} from "@locus-forge/locus-draw-puml-transfer";
import {
  locatePlantumlDiagnostics, parsePlantumlSource, printPlantumlSource, printPlantumlPreview,
  type PlantumlSourceResult, type LocatedSourceDiagnostic,
} from "@locus-forge/locus-draw-puml-transfer/source";

const parsed: PlantumlSourceResult = parsePlantumlSource("", { sourcePath: "legacy.puml" });
const text: string = printPlantumlSource(parsed.source);
const preview: string = printPlantumlPreview(parsed.source);
const messages: LocatedSourceDiagnostic[] = locatePlantumlDiagnostics(parsed.diagnostics, parsed.locations, "legacy.puml");
const pages: TransferPage[] = (await renderPlantumlPages("server.puml")).pages.map(item => convertPlantumlSvg(item.svg));
