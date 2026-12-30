# Editable PlantUML examples

For a document that renders PlantUML, copy the source from the [native
gallery](../docs/catalog/README.md). The PNGs on this page show the
**editable scene after conversion**. Open the matching Excalidraw file to
move the elements or inspect their bindings.

## Transfer features

| Example | Source | Scene | Rendered image |
| --- | --- | --- | --- |
| Move a named rectangle with a grid comment | [Source](transfer/booking.puml) | [Scene](transfer/booking.excalidraw) | [PNG](transfer/booking.png) |
| Export a handwritten request as a reusable vector | [Source](transfer/fragment.puml) | [Scene](transfer/fragment.excalidraw) | [PNG](transfer/fragment.png) · [SVG](transfer/fragment.svg) |

## Compatibility examples

The following files use [the legacy C4 extensions](../docs/legacy/index.md).
Run `build --mode legacy` for these sources. They rely on the
[compatibility include](../transfer/assets/locus-map.puml) in this repository.
Shop citations illustrate the format and refer to fictional projects.

| Source features | Source | Scene | Rendered image |
| --- | --- | --- | --- |
| Two-card shop context | [Source](legacy/minimal.puml) | [Scene](legacy/minimal.excalidraw) | [PNG](legacy/minimal.png) |
| Shop backend and system boundary | [Source](legacy/c4.puml) | [Scene](legacy/c4.excalidraw) | [PNG](legacy/c4.png) |
| Checkout with supporting details | [Source](legacy/editorial.puml) | [Scene](legacy/editorial.excalidraw) | [PNG](legacy/editorial.png) |
| A curved route between fixed ports | [Source](legacy/curved.puml) | [Scene](legacy/curved.excalidraw) | [PNG](legacy/curved.png) |
| How native sources become editable scenes | [Source](legacy/transfer-workflow.puml) | [Scene](legacy/transfer-workflow.excalidraw) | [PNG](legacy/transfer-workflow.png) |

| Card profiles | Source | Scene | Rendered image |
| --- | --- | --- | --- |
| Reference C4 cards | [Source](profiles/c4-reference-v1.puml) | [Scene](profiles/c4-reference-v1.excalidraw) | [PNG](profiles/c4-reference-v1.png) |
| Modern C4 cards | [Source](profiles/c4-modern-v1.puml) | [Scene](profiles/c4-modern-v1.excalidraw) | [PNG](profiles/c4-modern-v1.png) |
| Modern C4 with compact titles | [Source](profiles/c4-modern-v2.puml) | [Scene](profiles/c4-modern-v2.excalidraw) | [PNG](profiles/c4-modern-v2.png) |
| Editorial cards with tones | [Source](profiles/editorial-v2.puml) | [Scene](profiles/editorial-v2.excalidraw) | [PNG](profiles/editorial-v2.png) |
| Decision in a publishing workflow | [Source](profiles/editorial-v3.puml) | [Scene](profiles/editorial-v3.excalidraw) | [PNG](profiles/editorial-v3.png) |
| Local preview workflow | [Source](profiles/editorial-v4.puml) | [Scene](profiles/editorial-v4.excalidraw) | [PNG](profiles/editorial-v4.png) |
| Card shape, badge and icon | [Source](profiles/node-appearance.puml) | [Scene](profiles/node-appearance.excalidraw) | [PNG](profiles/node-appearance.png) |

| Routing | Source | Scene | Rendered image |
| --- | --- | --- | --- |
| Compact research workflow | [Source](routing/compact-research.puml) | [Scene](routing/compact-research.excalidraw) | [PNG](routing/compact-research.png) |
| Crossing connectors | [Source](routing/crossing.puml) | [Scene](routing/crossing.excalidraw) | [PNG](routing/crossing.png) |
| Same handoff with a detour | [Source](routing/detour.puml) | [Scene](routing/detour.excalidraw) | [PNG](routing/detour.png) |
| Automatic fork | [Source](routing/fork-auto.puml) | [Scene](routing/fork-auto.excalidraw) | [PNG](routing/fork-auto.png) |
| Separate exits on a fork | [Source](routing/fork-ports.puml) | [Scene](routing/fork-ports.excalidraw) | [PNG](routing/fork-ports.png) |
| Three producers, one receiver | [Source](routing/merge-horizontal.puml) | [Scene](routing/merge-horizontal.excalidraw) | [PNG](routing/merge-horizontal.png) |
| Return path outside the main column | [Source](routing/returns.puml) | [Scene](routing/returns.excalidraw) | [PNG](routing/returns.png) |

The automatic fork has eight arrow ends near corners. Setting the ports
moves all eight away from the corners. The detour removes the intersection
in the crossing example. To inspect these measurements after installing
the transfer dependencies, run this from the repository root.

```sh
node transfer/scripts/measure-routes.mjs examples/routing/*.excalidraw
```

## Scenes for the documentation gallery

Each row uses the exact source bundled with the standalone skill.
Compare the **Native** and **Converted** columns for differences in
typography and shapes.

| Diagram | Source | Native | Editable | Converted |
| --- | --- | --- | --- | --- |
| [C4 context](../skills/locus-draw-puml/references/types/c4-context.md) | [Source](../skills/locus-draw-puml/assets/types/c4-context/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/c4-context/plantuml.png) | [Scene](catalog/c4-context.excalidraw) | [PNG](catalog/c4-context.png) |
| [C4 containers](../skills/locus-draw-puml/references/types/c4-container.md) | [Source](../skills/locus-draw-puml/assets/types/c4-container/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/c4-container/plantuml.png) | [Scene](catalog/c4-container.excalidraw) | [PNG](catalog/c4-container.png) |
| [C4 components](../skills/locus-draw-puml/references/types/c4-component.md) | [Source](../skills/locus-draw-puml/assets/types/c4-component/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/c4-component/plantuml.png) | [Scene](catalog/c4-component.excalidraw) | [PNG](catalog/c4-component.png) |
| [C4 Code](../skills/locus-draw-puml/references/types/c4-code.md) | [Source](../skills/locus-draw-puml/assets/types/c4-code/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/c4-code/plantuml.png) | [Scene](catalog/c4-code.excalidraw) | [PNG](catalog/c4-code.png) |
| [C4 Dynamic](../skills/locus-draw-puml/references/types/c4-dynamic.md) | [Source](../skills/locus-draw-puml/assets/types/c4-dynamic/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/c4-dynamic/plantuml.png) | [Scene](catalog/c4-dynamic.excalidraw) | [PNG](catalog/c4-dynamic.png) |
| [Architecture delta](../skills/locus-draw-puml/references/types/architecture-delta.md) | [Source](../skills/locus-draw-puml/assets/types/architecture-delta/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/architecture-delta/plantuml.png) | [Scene](catalog/architecture-delta.excalidraw) | [PNG](catalog/architecture-delta.png) |
| [IT current state](../skills/locus-draw-puml/references/types/it-state.md) | [Source](../skills/locus-draw-puml/assets/types/it-state/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/it-state/plantuml.png) | [Scene](catalog/it-state.excalidraw) | [PNG](catalog/it-state.png) |
| [Nested systems](../skills/locus-draw-puml/references/types/nested.md) | [Source](../skills/locus-draw-puml/assets/types/nested/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/nested/plantuml.png) | [Scene](catalog/nested.excalidraw) | [PNG](catalog/nested.png) |
| [Layer stack](../skills/locus-draw-puml/references/types/layers.md) | [Source](../skills/locus-draw-puml/assets/types/layers/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/layers/plantuml.png) | [Scene](catalog/layers.excalidraw) | [PNG](catalog/layers.png) |
| [High-level overview](../skills/locus-draw-puml/references/types/high-level.md) | [Source](../skills/locus-draw-puml/assets/types/high-level/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/high-level/plantuml.png) | [Scene](catalog/high-level.excalidraw) | [PNG](catalog/high-level.png) |
| [Medallion architecture](../skills/locus-draw-puml/references/types/medallion.md) | [Source](../skills/locus-draw-puml/assets/types/medallion/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/medallion/plantuml.png) | [Scene](catalog/medallion.excalidraw) | [PNG](catalog/medallion.png) |
| [Data flow](../skills/locus-draw-puml/references/types/data-flow.md) | [Source](../skills/locus-draw-puml/assets/types/data-flow/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/data-flow/plantuml.png) | [Scene](catalog/data-flow.excalidraw) | [PNG](catalog/data-flow.png) |
| [Data platform integration](../skills/locus-draw-puml/references/types/dp-integration.md) | [Source](../skills/locus-draw-puml/assets/types/dp-integration/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/dp-integration/plantuml.png) | [Scene](catalog/dp-integration.excalidraw) | [PNG](catalog/dp-integration.png) |
| [Data platform access matrix](../skills/locus-draw-puml/references/types/dp-security-matrix.md) | [Source](../skills/locus-draw-puml/assets/types/dp-security-matrix/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/dp-security-matrix/plantuml.png) | [Scene](catalog/dp-security-matrix.excalidraw) | [PNG](catalog/dp-security-matrix.png) |
| [Deployment](../skills/locus-draw-puml/references/types/deployment.md) | [Source](../skills/locus-draw-puml/assets/types/deployment/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/deployment/plantuml.png) | [Scene](catalog/deployment.excalidraw) | [PNG](catalog/deployment.png) |
| [UML class](../skills/locus-draw-puml/references/types/uml-class.md) | [Source](../skills/locus-draw-puml/assets/types/uml-class/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/uml-class/plantuml.png) | [Scene](catalog/uml-class.excalidraw) | [PNG](catalog/uml-class.png) |
| [Database schema](../skills/locus-draw-puml/references/types/db-schema.md) | [Source](../skills/locus-draw-puml/assets/types/db-schema/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/db-schema/plantuml.png) | [Scene](catalog/db-schema.excalidraw) | [PNG](catalog/db-schema.png) |
| [Flowchart](../skills/locus-draw-puml/references/types/branching-process.md) | [Source](../skills/locus-draw-puml/assets/types/branching-process/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/branching-process/plantuml.png) | [Scene](catalog/branching-process.excalidraw) | [PNG](catalog/branching-process.png) |
| [Sequence](../skills/locus-draw-puml/references/types/sequence.md) | [Source](../skills/locus-draw-puml/assets/types/sequence/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/sequence/plantuml.png) | [Scene](catalog/sequence.excalidraw) | [PNG](catalog/sequence.png) |
| [State machine](../skills/locus-draw-puml/references/types/state-machine.md) | [Source](../skills/locus-draw-puml/assets/types/state-machine/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/state-machine/plantuml.png) | [Scene](catalog/state-machine.excalidraw) | [PNG](catalog/state-machine.png) |
| [Numbered steps](../skills/locus-draw-puml/references/types/steps.md) | [Source](../skills/locus-draw-puml/assets/types/steps/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/steps/plantuml.png) | [Scene](catalog/steps.excalidraw) | [PNG](catalog/steps.png) |
| [Timeline](../skills/locus-draw-puml/references/types/timeline.md) | [Source](../skills/locus-draw-puml/assets/types/timeline/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/timeline/plantuml.png) | [Scene](catalog/timeline.excalidraw) | [PNG](catalog/timeline.png) |
| [Swimlane](../skills/locus-draw-puml/references/types/swimlane.md) | [Source](../skills/locus-draw-puml/assets/types/swimlane/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/swimlane/plantuml.png) | [Scene](catalog/swimlane.excalidraw) | [PNG](catalog/swimlane.png) |
| [Feedback loop](../skills/locus-draw-puml/references/types/loop.md) | [Source](../skills/locus-draw-puml/assets/types/loop/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/loop/plantuml.png) | [Scene](catalog/loop.excalidraw) | [PNG](catalog/loop.png) |
| [Gantt chart](../skills/locus-draw-puml/references/types/gantt.md) | [Source](../skills/locus-draw-puml/assets/types/gantt/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/gantt/plantuml.png) | [Scene](catalog/gantt.excalidraw) | [PNG](catalog/gantt.png) |
| [Linear process](../skills/locus-draw-puml/references/types/linear-process.md) | [Source](../skills/locus-draw-puml/assets/types/linear-process/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/linear-process/plantuml.png) | [Scene](catalog/linear-process.excalidraw) | [PNG](catalog/linear-process.png) |
| [Staged process](../skills/locus-draw-puml/references/types/staged-process.md) | [Source](../skills/locus-draw-puml/assets/types/staged-process/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/staged-process/plantuml.png) | [Scene](catalog/staged-process.excalidraw) | [PNG](catalog/staged-process.png) |
| [Kanban board](../skills/locus-draw-puml/references/types/kanban.md) | [Source](../skills/locus-draw-puml/assets/types/kanban/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/kanban/plantuml.png) | [Scene](catalog/kanban.excalidraw) | [PNG](catalog/kanban.png) |
| [User journey](../skills/locus-draw-puml/references/types/journey.md) | [Source](../skills/locus-draw-puml/assets/types/journey/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/journey/plantuml.png) | [Scene](catalog/journey.excalidraw) | [PNG](catalog/journey.png) |
| [Service blueprint](../skills/locus-draw-puml/references/types/service-blueprint.md) | [Source](../skills/locus-draw-puml/assets/types/service-blueprint/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/service-blueprint/plantuml.png) | [Scene](catalog/service-blueprint.excalidraw) | [PNG](catalog/service-blueprint.png) |
| [Story map](../skills/locus-draw-puml/references/types/story-map.md) | [Source](../skills/locus-draw-puml/assets/types/story-map/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/story-map/plantuml.png) | [Scene](catalog/story-map.excalidraw) | [PNG](catalog/story-map.png) |
| [Event modeling](../skills/locus-draw-puml/references/types/event-modeling.md) | [Source](../skills/locus-draw-puml/assets/types/event-modeling/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/event-modeling/plantuml.png) | [Scene](catalog/event-modeling.excalidraw) | [PNG](catalog/event-modeling.png) |
| [Entity relationship](../skills/locus-draw-puml/references/types/entity-relationship.md) | [Source](../skills/locus-draw-puml/assets/types/entity-relationship/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/entity-relationship/plantuml.png) | [Scene](catalog/entity-relationship.excalidraw) | [PNG](catalog/entity-relationship.png) |
| [Git graph](../skills/locus-draw-puml/references/types/git-graph.md) | [Source](../skills/locus-draw-puml/assets/types/git-graph/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/git-graph/plantuml.png) | [Scene](catalog/git-graph.excalidraw) | [PNG](catalog/git-graph.png) |
| [Roadmap tree](../skills/locus-draw-puml/references/types/roadmap-tree.md) | [Source](../skills/locus-draw-puml/assets/types/roadmap-tree/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/roadmap-tree/plantuml.png) | [Scene](catalog/roadmap-tree.excalidraw) | [PNG](catalog/roadmap-tree.png) |
| [Task tree](../skills/locus-draw-puml/references/types/task-tree.md) | [Source](../skills/locus-draw-puml/assets/types/task-tree/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/task-tree/plantuml.png) | [Scene](catalog/task-tree.excalidraw) | [PNG](catalog/task-tree.png) |
| [Organization chart](../skills/locus-draw-puml/references/types/org-chart.md) | [Source](../skills/locus-draw-puml/assets/types/org-chart/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/org-chart/plantuml.png) | [Scene](catalog/org-chart.excalidraw) | [PNG](catalog/org-chart.png) |
| [Fishbone](../skills/locus-draw-puml/references/types/fishbone.md) | [Source](../skills/locus-draw-puml/assets/types/fishbone/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/fishbone/plantuml.png) | [Scene](catalog/fishbone.excalidraw) | [PNG](catalog/fishbone.png) |
| [Dependency graph](../skills/locus-draw-puml/references/types/dependency.md) | [Source](../skills/locus-draw-puml/assets/types/dependency/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/dependency/plantuml.png) | [Scene](catalog/dependency.excalidraw) | [PNG](catalog/dependency.png) |
| [SBGN process fragment](../skills/locus-draw-puml/references/types/sbgn.md) | [Source](../skills/locus-draw-puml/assets/types/sbgn/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/sbgn/plantuml.png) | [Scene](catalog/sbgn.excalidraw) | [PNG](catalog/sbgn.png) |
| [Requirement traceability](../skills/locus-draw-puml/references/types/requirement-traceability.md) | [Source](../skills/locus-draw-puml/assets/types/requirement-traceability/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/requirement-traceability/plantuml.png) | [Scene](catalog/requirement-traceability.excalidraw) | [PNG](catalog/requirement-traceability.png) |
| [Schedule network](../skills/locus-draw-puml/references/types/schedule-network.md) | [Source](../skills/locus-draw-puml/assets/types/schedule-network/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/schedule-network/plantuml.png) | [Scene](catalog/schedule-network.excalidraw) | [PNG](catalog/schedule-network.png) |
| [Quadrant chart](../skills/locus-draw-puml/references/types/quadrant.md) | [Source](../skills/locus-draw-puml/assets/types/quadrant/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/quadrant/plantuml.png) | [Scene](catalog/quadrant.excalidraw) | [PNG](catalog/quadrant.png) |
| [Ranked pyramid](../skills/locus-draw-puml/references/types/pyramid.md) | [Source](../skills/locus-draw-puml/assets/types/pyramid/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/pyramid/plantuml.png) | [Scene](catalog/pyramid.excalidraw) | [PNG](catalog/pyramid.png) |
| [Bar chart](../skills/locus-draw-puml/references/types/bar.md) | [Source](../skills/locus-draw-puml/assets/types/bar/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/bar/plantuml.png) | [Scene](catalog/bar.excalidraw) | [PNG](catalog/bar.png) |
| [Treemap](../skills/locus-draw-puml/references/types/treemap.md) | [Source](../skills/locus-draw-puml/assets/types/treemap/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/treemap/plantuml.png) | [Scene](catalog/treemap.excalidraw) | [PNG](catalog/treemap.png) |
| [Line chart](../skills/locus-draw-puml/references/types/line.md) | [Source](../skills/locus-draw-puml/assets/types/line/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/line/plantuml.png) | [Scene](catalog/line.excalidraw) | [PNG](catalog/line.png) |
| [Scatter plot](../skills/locus-draw-puml/references/types/scatter.md) | [Source](../skills/locus-draw-puml/assets/types/scatter/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/scatter/plantuml.png) | [Scene](catalog/scatter.excalidraw) | [PNG](catalog/scatter.png) |
| [Wardley map](../skills/locus-draw-puml/references/types/wardley.md) | [Source](../skills/locus-draw-puml/assets/types/wardley/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/wardley/plantuml.png) | [Scene](catalog/wardley.excalidraw) | [PNG](catalog/wardley.png) |
| [Unit grid](../skills/locus-draw-puml/references/types/unit-grid.md) | [Source](../skills/locus-draw-puml/assets/types/unit-grid/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/unit-grid/plantuml.png) | [Scene](catalog/unit-grid.excalidraw) | [PNG](catalog/unit-grid.png) |
| [Venn diagram](../skills/locus-draw-puml/references/types/venn.md) | [Source](../skills/locus-draw-puml/assets/types/venn/plantuml.puml) | [PNG](../skills/locus-draw-puml/assets/types/venn/plantuml.png) | [Scene](catalog/venn.excalidraw) | [PNG](catalog/venn.png) |

## Rebuild the scenes

Run from the repository root with the [transfer prerequisites](../transfer/README.md#build-a-scene)
installed. The first check uses temporary outputs and leaves the gallery intact.

```sh
npm --prefix transfer ci
npm --prefix transfer run build
npm run scenes:check
```

After editing an example, regenerate its tracked exports. The command below
replaces the three named examples. Omit the names to replace every editable
scene and its matching image. Inspect the resulting files before committing.

```sh
npm run scenes:rebuild -- sequence booking fork-ports
npm run test:examples
```

The [native catalog build](../docs/catalog/README.md#maintain-the-gallery)
updates the documentation previews separately.
