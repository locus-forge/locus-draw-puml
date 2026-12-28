---
title: "Legacy placement and routing"
type: guide
status: active
updated: "2026-12-27T23:08:23Z"
source_commit: "f5f094ad50bf"
update_event: "user_request"
context: "changes=L files=15"
description: "Place cards and repair routes in compatibility mode."
---

# Legacy placement and routing

[Legacy builds](index.md) · [Layout fields](source-schema.md#layout) · [Macro syntax](plantuml-macros.md#layout)

Preserve the layout of an existing source unless a change is requested.
For a new directed view, start at the top and follow the path down to
the outcome. Use left to right when clearer or requested. Place helpers
beside their callers and stores near their writers. Leave room for labels
and returns, even if the path extends past one screen at reading size.
Choose the [card profile](cards.md#profiles) before setting gaps. Recheck
the rendered paths and labels at reading size after each adjustment.

## Declared main reading path

For a downward path in automatic mode, pair `LM_MainPath("entry process result")`
with `LAYOUT_TOP_DOWN()`. The legacy engine puts a declared path on one row
when the direction is omitted. Without a declared path it defaults to
top-to-bottom placement. Use `LAYOUT_LEFT_RIGHT()` or `LAYOUT_LANDSCAPE()`
to request horizontal flow.

The declaration can precede the nodes. Include at least two distinct known
IDs. The JSON equivalent is root `mainPath: ["entry", "process", "result"]`.
The shared layout engine turns it into a placement hint and leaves room
along the path for connector labels. Grid and explicit layouts keep the
declaration without moving the nodes.

Automatic placement keeps related cards near their path nodes and groups
reading areas together. A cross-axis hint can choose the side of a branch.
A hint fixing a position along the reading axis can move a branch outside
the path span. Check the entry and outcome after adding hints.

- Use `LM_Row("a b c")` or `LM_Column("a b c")` to preserve order on a
  screen row or column. A lane follows the reading axis.
- Use `LM_Place(node, top)`, `bottom`, `left` or `right` for an individual
  preference. [Direction hints](plantuml-macros.md#layout) constrain a pair.
- Avoid repeating the main path with a row or lane. Conflicting alignments,
  repeated IDs and ordering cycles can prevent layout.

## Cells and explicit positions

Start with automatic placement for a new diagram. Reserve manual cells for
supplied positions or requested axes. Choose one mode for the entire diagram.

| Mode | Placement |
| --- | --- |
| Automatic | Leave out all `LM_Cell` and `LM_Position` calls. Inspect the initial result before adding hints. |
| Grid | Assign one unique `LM_Cell(node, row, column)` to every node. Row and column are integer indices from 0 through 63. |
| Explicit | Set `LM_Position(node, x, y)` for every node. These are the card’s top-left coordinates in scene units. |

The legacy grid uses **row first**. [Ordinary transfer](../transfer/index.md#move-a-named-shape)
uses horizontal and vertical offsets from a shape’s center.

In a grid, each column fits its widest card and each row its tallest content.
Cards center horizontally and align at their top edges. Empty rows and
columns retain their gaps. `LM_GridGap(x, y)` selects horizontal and vertical
gaps of 24–240 units. Typical defaults are 72 by 80 for reference C4 and
48 by 64 for editorial cards. Try 160 horizontal units for C4 neighbors
with a labeled connection. See the [shop layout](../../examples/legacy/c4.puml).

Place a note in a free cell with `$place="cell:2,1,2"` to span two columns
from row 2, column 1. To place it under a card, use `$place="below:orders"`.
Include `$area="backend"` if the note belongs inside that area and the card
is a direct member. Otherwise a boundary can cross the note and produce
`AREA_NOTE_BOUNDARY`.

## Ports and bends

A port fixes the point where a link meets a card. A bend sets the path
between the two ends. Change the appropriate one after inspecting the
actual route. In `LM_Ports` the first side belongs to the source, the
second to the target. A fraction ranges from 0.1 to 0.9 and defaults to 0.5.
Top and bottom fractions increase from left to right. Left and right
fractions increase from top to bottom.

Compare [automatic attachment](../../examples/routing/fork-auto.png)
with [separate exits and entries](../../examples/routing/fork-ports.png).
These calls from the [fork source](../../examples/routing/fork-ports.puml)
keep the two alternatives in destination order.

```plantuml
LM_Ports("ask-solo", "bottom 0.25", "top 0.5")
LM_Ports("ask-team", "bottom 0.75", "top 0.5")
LM_Ports("solo-review", "bottom 0.5", "top 0.25")
LM_Ports("team-review", "bottom 0.5", "top 0.75")
```

| Problem | Example and repair |
| --- | --- |
| Several inputs | [Horizontal merge](../../examples/routing/merge-horizontal.puml) assigns left-side fractions 0.25, 0.5 and 0.75 in producer order. |
| Rework paths | [Returns](../../examples/routing/returns.puml) reserves the central column for forward work and separates corrections by destination. |
| Dense branches | [Compact research](../../examples/routing/compact-research.puml) pairs measured positions with explicit ports. |
| Obstruction | Compare [the crossing](../../examples/routing/crossing.png) with [the detour](../../examples/routing/detour.png). The [detour source](../../examples/routing/detour.puml) takes the copy link below the review step. |

Use `LM_LabelAt("payments-provider", 0.75, right)` for a label that hits a
boundary. The fraction is 0.1–0.9 along the link. The side is `above`,
`below`, `left` or `right`. An optional fourth argument supplies 8–24 units
of clearance, default 8.

When a route must pass through measured points, set both port sides and
specify 1–16 points as in `LM_Route("copy-archive", "375,308 375,430 760,430 760,308")`.
Straight lines reject waypoints. Successive orthogonal waypoints must share
one coordinate. A curved path passes through its ordered waypoints.
A fixed end does not require a perpendicular approach.

## Default routing and fallback

`LM_LineShape` chooses the global style and `LM_Shape` overrides it for a
named relation. A direct `curved` path can stay straight. Detours use smooth
curves. Choose `rounded` for soft bends, `orthogonal` for sharp right angles
or `straight` for one unobstructed segment. The [parcel example](../../examples/legacy/curved.puml)
keeps the default curves and specifies both endpoints.

With no global routing setting, the legacy builder tries `curved` first.
If at least one relation inherits that default and every blocking error
can depend on routing, the builder can retry the diagram with `rounded`.
Explicit relation shapes survive the retry. An explicit global setting,
including `curved`, disables this fallback.

Eligible problems include unreadable curves, obstructions on curved links,
an exhausted label search, collisions, missing label slots and route-dependent
image or readability limits. Source errors, browser errors and card text
overflow require separate fixes.

Each attempt has its own time and work budget. A successful retry reports
`DEFAULT_ROUTING_FALLBACK` in the result and `diagnostics.json`. The original
source in `source.map.json` retains the omitted setting. A repeated identical
failure is reported once. Different failures identify the curved and rounded
attempts separately.

## Repair a route

For a horizontal corridor the renderer can wrap a label at spaces over up
to three lines. It preserves authored `\n` breaks and keeps the original
source text. Vertical labels stay beside their line. The renderer may
increase an unspecified gap within its layout budget. An explicit gap stays
fixed. Inspect the main path, labels, arrowheads and legend after each repair.

| Diagnostic | What to try |
| --- | --- |
| `ROUTE_COMPARISON_LIMIT` | A feasible candidate survived a bounded search. Inspect its corners, label positions and crossings. |
| `DECLARED_ROUTE_OBSTRUCTED` | Move overlapping cards, separate ports or add a clear passage. For an obstructed curve, test `LM_Shape("rel", rounded)` on that link or `LM_LineShape(rounded)` globally. Check remaining overrides. |
| `CURVE_UNREADABLE`, `LABEL_NO_SLOT` | For a blocked label, shorten or wrap it, free a waypoint or adjust spacing. For an unreadable path, revise ports or use rounded bends. |
| `SHAPE_ROUTE_CONFLICT` | Remove the waypoints or select a compatible shape. |
| `LAYOUT_RESOURCE_LIMIT` | Check the reported collection. A shared label-search budget can expire at a different link from the one causing the conflict. Reduce competing routes before increasing spacing. |
| `EDGE_ROUTE_DETOUR`, `ADJACENT_EDGE_DETOUR` | Check facing sides, label width and endpoint order. A large detour can reflect a blocked label corridor. |
| `TIGHT_CORRIDOR`, `AREA_ROUTE_OUTSIDE` | Move transit links away from neighboring cards, adjust the gap or move labels inside the boundary. |
| `PAGE_PART_HIDDEN` | Restore enough space for the area title or note. |
| `RASTER_LIMIT`, `RENDERED_TEXT_MIN` | Check export dimensions and text at the delivery scale. Preserve required steps, guards and labels while changing the layout. |
