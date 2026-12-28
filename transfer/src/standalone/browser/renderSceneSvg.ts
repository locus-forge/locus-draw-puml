import { svgExportFiles } from '@locus-forge/locus-draw/scene/browser';
type SvgScene = Pick<Parameters<typeof import("@excalidraw/excalidraw").exportToSvg>[0], "elements" | "appState" | "files">;

export async function renderSceneSvg({ elements, appState, files }: SvgScene, exportPadding: number) {
  const { exportToSvg } = await import("@excalidraw/excalidraw");
  const svg = await exportToSvg({ elements, appState, files: svgExportFiles(files), exportPadding });
  return new XMLSerializer().serializeToString(svg) + "\n";
}
