/** Render native diagrams in Node, convert SVG pages to editable elements, or build interactive HTML. */
export { convertPlantumlSvg } from './scene.js';
export type { TransferAddress, TransferElement, TransferFile, TransferPage, TransferStats } from './scene.js';
export { renderPlantumlPages } from './runner.js';
export type { PlantumlExecutable, RenderResult, RenderedPage } from './runner.js';
export type { ExpandedSource, LineOrigin } from './includes.js';
export { buildPlantumlHtml, normalizePlantumlSvgForHtml } from './html-svg.js';
export type {
  BuildPlantumlHtmlOptions,
  BuildPlantumlHtmlResult,
  NormalizePlantumlSvgOptions,
  NormalizedPlantumlSvg,
  PlantumlHtmlTheme,
} from './html-svg.js';
