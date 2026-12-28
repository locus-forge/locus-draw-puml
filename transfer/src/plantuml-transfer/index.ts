/** Render native diagrams in Node and convert each SVG page to editable elements. */
export { convertPlantumlSvg } from './scene.js';
export type { TransferAddress, TransferElement, TransferFile, TransferPage, TransferStats } from './scene.js';
export { renderPlantumlPages } from './runner.js';
export type { PlantumlExecutable, RenderResult, RenderedPage } from './runner.js';
export type { ExpandedSource, LineOrigin } from './includes.js';
