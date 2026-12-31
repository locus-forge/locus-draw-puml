---
title: "Transfer a PlantUML diagram to Excalidraw"
type: guide
status: active
updated: "2026-12-27T23:08:22Z"
source_commit: "f5f094ad50bf"
update_event: "user_request"
context: "changes=L files=15"
description: "Preserve the source layout, adjust individual positions when needed and attach details."
---

# Transfer a PlantUML diagram to Excalidraw

Use the [native examples](../catalog/README.md) directly in documentation
that renders PlantUML. When a reader needs to move shapes and edit labels,
the optional transfer package converts PlantUML’s SVG pages into editable
objects. Preserve the supplied composition, reading direction and boundaries.
For a new directed diagram, [plan the path in the source](../../skills/locus-draw-puml/references/authoring.md#choose-a-reading-direction)
before conversion. Existing C4 sources with `LM_*` declarations or schema-v1
JSON use the [legacy builder](../legacy/index.md).

## Build and compare two outputs

[Build the transfer package](../../transfer/README.md#build-a-scene) and
run these commands from the repository root. Start with a fresh
`build/transfer-example` directory. The [booking source](../../examples/transfer/booking.puml)
contains two rectangles and a directed request. Its two placement comments
ask the transfer to move the API.

```sh
mkdir -p build/transfer-example
cp examples/transfer/booking.puml build/transfer-example/booking.puml
plantuml -charset UTF-8 -tpng build/transfer-example/booking.puml
plantuml -charset UTF-8 -tsvg build/transfer-example/booking.puml
node transfer/dist/bin/locus-draw-puml.js build \
  --source build/transfer-example/booking.puml \
  --out-dir build/transfer-example/booking --svg
```

PlantUML writes the native PNG and SVG beside the source copy. It ignores
the placement comments. The CLI writes the restored scene and its PNG and
SVG in the new `booking/` directory. Use a fresh output directory on each
attempt. Compare the [transferred PNG](../../examples/transfer/booking.png)
and [editable scene](../../examples/transfer/booking.excalidraw).

The first page uses the input stem. Additional pages use `_001`, `_002` and
so on. Every page has a grid report. Pages with details or sources also get
a details report. See the [command contract](../../transfer/docs/contract.md#select-a-command)
for file limits, browser options and timeouts.

## Move a named shape

Inspect the native layout first. Adjust a position only to repair a specific
handoff or honor an explicit placement request. Keep the remaining elements
in their original positions. For example, the [C4 component source](../../skills/locus-draw-puml/assets/types/c4-component/plantuml.puml)
already orders its three components from top to bottom. Its [editable scene](../../examples/catalog/c4-component.excalidraw)
needs no placement records.

For an adjustment, read `<stem>.grid.json` from an initial build and identify
the shape by its `name`. Use the full alias, Graphviz node name or unique last
dotted segment. Quote names containing spaces. Place each record on its own
line inside the intended diagram or page.

```plantuml
'draw: grid step (122, 105)
'draw: place api at (2, 1)
```

In this example, `form` defines the origin. The center of `api` moves two
horizontal steps to the right and one vertical step down. The difference
between their centers is 244 by 105 scene units. In `booking.grid.json`,
check `origin.element`, `step` and the `api` entry’s `placed.to` value of
`[2, 1]`. The form stays in place. The API label moves with its shape,
and the request line follows the new position.

- Cells accept whole and half steps. The first number is horizontal.
  Define at most one positive step per page and one placement per shape.
- Without a step, the converter measures median gaps between neighboring
  rows and columns of centers. A single row or column can borrow the
  other axis’s step. Specify both values for `DRAW_GRID_UNDEFINED`.
- `cell` reports the measured position and `nearest` the closest valid
  cell. Check `notOnGrid` for objects such as sequence participants.
  Lifelines, unnamed activity steps and populated boundaries cannot be
  repositioned as individual shapes.
- For multiple pages, place records after the correct start directive
  or `newpage` line. If preprocessing obscures page boundaries, isolate
  the affected diagram in its own file to resolve `DRAW_RECORD_PAGE`.

## Export interactive HTML (no Chromium)

When readers only need an interactive, zoomable HTML page with clickable notes
and source citations, use `locus-draw-puml html` instead of transferring to
Excalidraw. Keep the `.puml` file 100% pure PlantUML and place notes in a
sidecar `.notes.mjs` or `.notes.json` file:

```sh
node transfer/dist/bin/locus-draw-puml.js html \
  --source build/transfer-example/orders.notes.mjs \
  --out build/transfer-example/orders.html
```

Or pass a clean `.puml` with optional `--notes` (omitting `--notes` writes a
zoomable SVG page without clickable notes):

```sh
node transfer/dist/bin/locus-draw-puml.js html \
  --source build/transfer-example/orders.puml \
  --notes build/transfer-example/orders.notes.json \
  --out build/transfer-example/orders.html \
  --theme editorial \
  --layout split-right \
  --no-js-notes
```

- `--theme editorial` (default) preserves PlantUML's paper canvas and colors;
  `--theme t3-adaptive` adapts neutral fills and strokes while freezing dark
  saturated C4 containers.
- Clickable notes support Sequence, C4, Component/Deployment, Class, State, and
  `@startdot` diagrams. Activity diagrams (`ACTIVITY`) cannot bind companion
  targets (`PUML_ACTIVITY_TARGETS_UNSUPPORTED`).

## Attach details and sources with companion notes

Pass `--notes <file.notes.mjs|file.notes.json>` to `locus-draw-puml build` to
populate `<stem>.details.json` from a companion file without adding `LM_*`
comments to the `.puml` source:

```sh
node transfer/dist/bin/locus-draw-puml.js build \
  --source build/transfer-example/booking.puml \
  --notes build/transfer-example/booking.notes.mjs \
  --out-dir build/transfer-example/booking
```

Add `--no-js-notes` when only `.json` companion files should be loaded.
Combining `--notes` (or `html`) with `LM_Details` / `LM_Sources` comments in
the `.puml` source fails with `TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES`.
Open `<stem>.details.json` and check `sceneId` against the saved
`<stem>.excalidraw` scene (`customData.plantuml.name`).

### Legacy compatibility: inline `LM_Details` and `LM_Sources` comments

Existing `.puml` files that embed `/' LM_Details(<name>) ... '/` and
`' LM_Sources(<name>, ...)` comments still work with `locus-draw-puml build`
when `--notes` is omitted, emitting a `TRANSFER_DEPRECATED_LM_COMMENTS` warning.

```plantuml
@startuml
rectangle "Booking form" as form
rectangle "Booking API" as api
form --> api : Reserve seat
/' LM_Details(api)
Checks **seat availability** before confirming a booking.
'/
' LM_Sources(api, docs/booking.md, src/booking.ts:12-40)
@enduml
```

```sh
node transfer/dist/bin/locus-draw-puml.js build \
  --source build/transfer-example/annotated.puml \
  --out-dir build/transfer-example/annotated
```

Keep the opening and closing lines in one file and one include section.
Repeated blocks join with two newlines. A target allows 16,384 characters and 16
[portable citations](../legacy/source-schema.md#citations-and-relationship-text).
Quote values containing commas. Migrate new diagrams to sidecar `.notes.mjs` or
`.notes.json` files. The [details contract](../../transfer/docs/contract.md#details-and-sources)
lists the report fields. The [legacy language](../legacy/plantuml-macros.md#details-blocks)
has a separate form for details on relations.

## Check the result

1. Verify the native render of every requested page. If PlantUML reports an
   error, check its syntax, installed renderer version and Graphviz support.
   Use [literal local includes](../../transfer/docs/contract.md#input-files-and-tools)
   or standard-library includes. Remote or computed reads fail.
2. Inspect `diagnostics.json` for `officialScene`, `officialRestore` and the
   expected pages. Compare the native image with the exported scene at
   reading size. On a large canvas, inspect each part at that scale even
   when the whole diagram spans several screens. Check the [style](style.md)
   if type or wrapping differs.
3. Trace each arrow. For `TRANSFER_UNBOUND_END`, move the endpoint in the
   editor and check which part follows. After a placement, inspect
   `DRAW_PLACE_OVERLAP` and `DRAW_LINK_CROSSING` warnings visually.
4. Verify any grid moves and detail bindings against the saved scene.
   Save and reopen in the intended application when users need to edit it.

Read [failure codes](../../transfer/docs/contract.md#resolve-failures)
alongside the actual JSON on stderr. A raster-only or unsupported SVG page
needs a different representation for editable output. If a native image
meets the requirement, keep the verified native render.
