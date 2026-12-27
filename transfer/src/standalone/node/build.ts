import { buildWithDefaultRouting, type DiagramSource, type SourceDiagnostic } from "@locus-forge/locus-draw/source";
import { withExportPage, type BrowserOptions } from "./exportSession.js";
import { publish } from "./publish.js";

/** The legacy router may retry the same build with an alternate default route. */
export async function legacyBuild(
  { source, diagnostics }: { source: Readonly<DiagramSource>; diagnostics: SourceDiagnostic[] },
  destination: string,
  options: BrowserOptions & { style?: "default" | "handwritten" },
): Promise<number> {
  const attempt = await withExportPage({ ...options, entry: "__drawBuild" }, (call) =>
    buildWithDefaultRouting(source, (candidate) => call({ source: candidate, style: options.style })),
  );
  const { scene, png, checks } = attempt.result;
  const combined = [...diagnostics, ...attempt.result.diagnostics, ...attempt.diagnostics];
  const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
  await publish(destination, [
    ["source.map.json", json(source)],
    [source.id + ".excalidraw", json(scene)],
    [source.id + ".png", Buffer.from(png, "base64")],
    ["diagnostics.json", json({ diagnostics: combined, checks })],
  ]);
  process.stdout.write(JSON.stringify({ output: destination, ...checks, diagnostics: combined }) + "\n");
  return 0;
}
