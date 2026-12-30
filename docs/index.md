---
title: "Locus Draw PUML documentation"
type: index
status: active
updated: "2026-12-30T21:22:03Z"
source_commit: "f54e8d4d4e93"
update_event: "user_request"
context: "changes=XL files=49"
description: "Choose native documentation, editable export or an existing legacy file."
---

# Locus Draw PUML documentation

## Embed a diagram

- [Choose a C4 or UML view and review the export](../skills/locus-draw-puml/references/architecture.md).
- [Choose a diagram by question](../skills/locus-draw-puml/references/index.md) and copy its starter.
- [Check what the documentation host accepts](../skills/locus-draw-puml/references/authoring.md) before adding wrappers or includes.
- [Use the offline gallery](catalog/README.md) to preview complete diagrams, copy Markdown or download source.
- [Install the skill](../README.md#give-the-skill-to-an-agent) in a project that uses PlantUML.

## Edit a diagram in Excalidraw

- [Set up scene transfer](../transfer/README.md) for an editable drawing.
- [Check placement, styling and details](transfer/index.md) that the converter recognizes.
- [Inspect a saved example](../examples/README.md) alongside its source and rendered PNG.
- [Look up CLI output and errors](../transfer/docs/contract.md) when a build fails.

## Move existing projects to this repository

A project that previously used the Draw CLI for PlantUML can keep its
`.puml` files. Install the [optional CLI from its local archive](../transfer/README.md#use-the-cli-from-another-project)
and change the executable name to `locus-draw-puml` for `build`, `preview`,
`compile` and `style add`. Pass `--mode legacy` for the older C4 macros.
Copy only the `style` preference into [the new settings file](../transfer/docs/contract.md#styles).
Keep JavaScript libraries and icon packs with Draw.

For programmatic use, import `parsePlantumlSource`, `printPlantumlSource`,
`printPlantumlPreview` and `locatePlantumlDiagnostics` from
`@locus-forge/locus-draw-puml-transfer/source`. Validation and projection
of JavaScript diagram data remain in `@locus-forge/locus-draw/source`.
Update consumers of the old text exports before upgrading Draw.

## Maintain older diagrams

[The compatibility guide](legacy/index.md) covers the earlier `LM_*`
declarations, source data and card profiles. Keep those extensions out of
examples meant to render directly in documentation.

For edits to this guide or the example pages, follow the
[documentation rules](AGENTS.md).
