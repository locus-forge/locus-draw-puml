---
title: "Maintain a legacy diagram"
type: guide
status: active
updated: "2026-12-27T22:11:11Z"
source_commit: "39664c9f7da6"
update_event: "created"
context: "changes=L files=13"
description: "Build or preview an existing source with the compatibility extension."
---

# Maintain a legacy diagram

Use the legacy builder for an existing schema-v1 JSON document or a C4
source with `LM_*` calls, closed tags or the `locus-map.puml` compatibility
include. Use [ordinary transfer](../transfer/index.md) for a native diagram
with optional placement or details comments. For a new diagram embedded in
documentation, start with the [native examples](../catalog/README.md).

| To change | Read |
| --- | --- |
| C4 statements, tags, aliases, extension calls and printing | [Legacy language](plantuml-macros.md) |
| Existing JSON, supported fields and validation limits | [Schema version 1](source-schema.md) |
| Card profile, text, icons, badges and supporting details | [Cards and descriptions](cards.md) |
| Main path, cells, ports, labels and failing routes | [Layout and routing](layout.md) |

## Compile and preview

[Build the optional package](../../transfer/README.md#build-a-scene) first.
Run these commands from the repository root. The [shop example](../../examples/legacy/minimal.puml)
has the diagram ID `shop-context` and illustrative source citations.

```sh
mkdir -p build/legacy-example
node transfer/dist/bin/locus-draw-puml.js compile \
  --source examples/legacy/minimal.puml --out build/legacy-example/shop.json
node transfer/dist/bin/locus-draw-puml.js preview \
  --source build/legacy-example/shop.json --out-dir build/legacy-example/preview
```

`compile` validates the source and writes a new JSON file. Its parent
directory must exist. `preview` writes a compatible graph and a copy of the
[compatibility include](../../transfer/assets/locus-map.puml) at
`artifacts/locus-map.puml` beside it. Both commands accept a legacy `.puml`
or `.json` file and run without PlantUML or a browser.

The preview drops element details. Source citations and other metadata can
still appear in its text. Review that text before sharing it. To see the
native layout, run PlantUML separately.

```sh
plantuml -charset UTF-8 -tpng build/legacy-example/preview/shop-context.preview.puml
```

Keep the original file if it contains raw CommonMark, card widths or other
[JSON-only fields](source-schema.md#root). Use the [canonical printer](plantuml-macros.md#printing-back)
when editing source programmatically.

## Build the card layout

A `.puml` file needs an explicit `--mode legacy` to apply its card layout.
A schema-v1 `.json` file selects this mode automatically. Compilation is
optional. The build reads the original file directly and requires a local
Chrome or Chromium.

```sh
node transfer/dist/bin/locus-draw-puml.js build --mode legacy \
  --source examples/legacy/minimal.puml --out-dir build/legacy-example/scene
```

Choose fresh destinations on each run. The CLI returns JSON on stdout and
reports failures on stderr. Check the following files under the scene directory.

| File | What to inspect |
| --- | --- |
| `source.map.json` | Admitted source, including the original details and citations |
| `shop-context.excalidraw` | Restored editable scene with two cards and a directed connection |
| `shop-context.png` | Exported image with 24 units of padding |
| `diagnostics.json` | Warnings, renderer version, restore checks, element count and PNG byte count |

The output name uses the diagram ID. If you see `ROUTE_COMPARISON_LIMIT`,
the router retained a feasible result after reaching its comparison budget.
Inspect the cart request line and its label. Compare the [reference PNG](../../examples/legacy/minimal.png)
and [editable scene](../../examples/legacy/minimal.excalidraw). Trace the main
path, verify guards at reading size and move a connected shape in the editor
if the handoff requires working bindings. The consuming application handles
any inspector, document and save or reopen checks.

## Diagnose a failure

Start with the first diagnostic’s code, path and message. For text, also
check the source line and column. Correct the original file and rebuild.

- [Import diagnostics](plantuml-macros.md#diagnostics) identify invalid statements, ordering and ignored presentation.
- [Schema diagnostics](source-schema.md#source-diagnostics) identify invalid fields and references.
- [Routing repairs](layout.md#repair-a-route) cover obstructed links, tight corridors and label collisions.
- [Command and renderer failures](../../transfer/docs/contract.md#resolve-failures) include invalid arguments, existing outputs and unavailable tools.
