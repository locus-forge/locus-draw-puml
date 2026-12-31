---
title: "Style a transferred diagram"
type: guide
status: active
updated: "2026-12-30T21:22:04Z"
source_commit: "f54e8d4d4e93"
update_event: "user_request"
context: "changes=XL files=49"
description: "Choose a native style or apply a handwritten font when transferring."
---

# Style a transferred diagram

[Transfer guide](index.md) · [Settings and profile paths](../../transfer/docs/contract.md#styles)

Choose the appearance at the layer that controls it. A PlantUML include
defines colors, stroke widths, corners and wrapping before layout. The
`--style handwritten` flag changes the transferred font to Excalifont
while retaining source fills. The two choices can be combined.

## Apply a style file

After [building the optional package](../../transfer/README.md#build-a-scene),
run the following commands from the repository root. This example assumes
the default `plantuml` profile or the `draw` profile.

```sh
mkdir -p build/transfer-example/style
node transfer/dist/bin/locus-draw-puml.js settings
node transfer/dist/bin/locus-draw-puml.js style add --dir build/transfer-example/style
```

`style add` copies the [bundled style](../../transfer/assets/draw-style.iuml)
and prints the include line. If the profile names a relative `.iuml` file,
it copies that file instead. A `handwritten` profile needs no include
and the command refuses it. For a one-off combination, copy the bundled
file into a fresh source folder and use the handwritten build flag.

Save this file as `build/transfer-example/style/portal.puml`. Put the returned
include **after** the C4 library so its role definitions are available.

```plantuml
@startuml
!include <C4/C4_Context>
!include draw-style.iuml
title C4 system context · Permit Portal
HIDE_PERSON_SPRITE()
Person(visitor, "Visitor", "Applies for a permit")
System(portal, "Permit Portal", "Issues visitor permits")
Rel(visitor, portal, "Submits visitor details")
legend
Cards identify people and systems by type.
The arrow points to the system receiving the request.
endlegend
@enduml
```

```sh
plantuml -charset UTF-8 -tpng build/transfer-example/style/portal.puml
node transfer/dist/bin/locus-draw-puml.js build \
  --source build/transfer-example/style/portal.puml \
  --out-dir build/transfer-example/styled-scene --style default
```

Use `--style default` to keep the source styling when a saved profile
requests handwritten text. For a handwritten comparison use a fresh
output directory and `--style handwritten`. Later PlantUML settings take
precedence, including any later `UpdateElementStyle` that can reset rounded
corners. In `@startdot`, style the Graphviz objects through DOT attributes.

A repeated copy with identical contents reports `copied: false`. A different
target file causes `STYLE_EXISTS`. Use the real directory for `STYLE_LINK`
and check the original profile-relative path for `STYLE_MISSING`.

## Keep C4 labels readable

Start with the appropriate library. Use [context](../../skills/locus-draw-puml/references/types/c4-context.md)
for people and surrounding systems, [containers](../../skills/locus-draw-puml/references/types/c4-container.md)
for applications and data stores, and [components](../../skills/locus-draw-puml/references/types/c4-component.md)
for the parts within one container.

The bundled style uses black relationship text with slate arrows. To
change only those two colors, place `UpdateRelStyle("#000000", "#52647A")`
after the standard C4 include. Name the role or status in text as well as
color.

| Role | Fill | Border | Text |
| --- | --- | --- | --- |
| Owned system | `#D9E8FA` | `#4B6F99` | `#17375B` |
| External system | `#EFF1F4` | `#97A4B2` | `#35455B` |
| Added or healthy | `#F0FDF4` | `#087F3F` | `#000000` |
| Changed | `#F5F3FF` | `#7C3AED` | `#000000` |
| Risk or critical path | `#FFFBEB` | `#D97706` | `#000000` |
| Removed or blocked | `#FEF2F2` | `#D92027` | `#000000` |

The first two rows match the bundled C4 styles. The remaining rows are
optional status colors for local overrides.

With `<C4/C4_Sequence>`, the bundled file sets message wrapping to 185,
participant margins to `0 36` and lifelines to `#64748B`. Technology stays
on its own line. With `SHOW_INDEX()`, replies using `Rel_Back` also receive
step numbers. The first 50 numeric indices use circled digits.

## Check the saved scene

The converter preserves supported fills, strokes, dashes, text colors,
sizes and bindings. Ordinary proportional text maps to Helvetica by
default. Bold and italic text render in the regular face. Inspect any
`TRANSFER_SIMPLIFIED_BOLD` and `TRANSFER_SIMPLIFIED_ITALIC` messages if
emphasis carries meaning.

Excalidraw uses one radius for a rectangle and caps it at one quarter of
the shorter side. `TRANSFER_SIMPLIFIED_CORNER_RADIUS` reports the original
and exported radii. Compare labels, lifelines, arrow tips and group
boundaries in the PNG before handing off the scene.
