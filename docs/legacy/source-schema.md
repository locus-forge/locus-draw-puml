---
title: "Schema version 1"
type: guide
status: active
updated: "2026-12-27T22:11:13Z"
source_commit: "39664c9f7da6"
update_event: "created"
context: "changes=L files=13"
description: "Validate the data model for legacy diagrams."
---

# Schema version 1

[Legacy builds](index.md) · [C4 and LM macros](plantuml-macros.md) · [Card profiles](cards.md) · [Layout](layout.md)

Use `parseDiagramSourceText(text)` and `validateDiagramSource(value)` from
`@locus-forge/locus-draw/source` for the shared JSON schema. Use
`@locus-forge/locus-draw-puml-transfer/source` for the legacy [text reader
and printers](../../transfer/README.md#use-the-nodejs-api).

Validation copies the input and freezes the returned root. Nested collections
remain mutable. The reader accepts up to 2,000,000 characters, 100,000 values
and 32 levels of nesting. It rejects duplicate keys, unknown fields, cycles,
sparse arrays, accessors and non-JSON values.

## Root

This complete example expresses a choice of presentation, one ordered
path and an automatic layout. It can be passed directly to `build` as a
`.json` source.

```json
{
  "schemaVersion": 1,
  "id": "shop",
  "title": "Checkout",
  "profile": "c4-reference-v1",
  "nodes": [
    { "id": "buyer", "kind": "person", "label": "Buyer" },
    { "id": "orders", "kind": "system", "label": "Orders" }
  ],
  "relations": [
    { "id": "buyer-orders", "from": "buyer", "to": "orders", "label": "Submits cart" }
  ],
  "mainPath": ["buyer", "orders"],
  "layout": { "mode": "auto", "direction": "LR" }
}
```

The required fields are `schemaVersion` (always `1`), `id`, `title` (1–256
characters), `profile` (an exact [profile ID](cards.md#profiles)), `nodes`
(1–500) and `layout`. Other root fields are optional.

| Field | Meaning |
| --- | --- |
| `question` | Reader question, 1–4,096 characters. Omit it to leave the heading out. |
| `language` | `en` by default, or `ru` |
| `relations` | Up to 2,000 directed relations |
| `areas` | Up to 64 reading areas |
| `page` | Page notes, eyebrow, footer and legend |
| `accent` | One internal node ID. Required for `editorial-v1`, optional for `editorial-v2` through `editorial-v5` and invalid for other profiles. |
| `mainPath` | 2–500 distinct known node IDs in reading order. See [the main path](layout.md#declared-main-reading-path). |
| `readingTree` | An object with `rootId` and ordered `edgeIds`. Every non-root node has one parent edge, all nodes are reachable and every relation belongs to the tree. |

Keep sources with `readingTree`, `nodes[].width`, `layout.cardWidthPolicy`
or an object-valued `page.legend.cardAnatomy` in JSON. The [canonical
printer](plantuml-macros.md#printing-back) refuses these fields.

IDs match `[A-Za-z0-9][A-Za-z0-9._:-]*` and have 1–128 characters.
`__proto__`, `prototype` and `constructor` are reserved. Nodes, relations,
areas and notes share one namespace. Legend item IDs are unique within the
legend. [Text aliases](plantuml-macros.md#identity-and-order) are stricter.

Ordinary text fields reject markup, list prefixes such as `- ` or `1. `,
control characters, bidi markers and invisible text. Use `• ` on separate
card body lines. Details have a [separate text policy](#citations-and-relationship-text).

## Nodes

Each node requires `id` and a visible `label` of 1–256 characters.

| Optional field | Accepted values and behavior |
| --- | --- |
| `kind` | `person`, `system`, `container`, `component` (default), `store`, `external`, `library` or `artifact`. Internal `decision` nodes are available in either modern C4 profile and `editorial-v3` through `editorial-v5`. |
| `external` | Boolean. The `external` kind implies true and rejects false. A store can be external. |
| `tag` | 1–48 characters or `null` to suppress the C4 default. Use uppercase for editorial tags. |
| `technology` | 0–120 characters |
| `body` | 0–240 characters. An empty body occupies no space. |
| `outcome` | 1–240 characters, only in `task-card-v1` |
| `details`, `detailsFormat`, `sources` | [Explanations and citations](#citations-and-relationship-text) |
| `tone` | `negative`, `caution` or `positive` in `editorial-v2` through `editorial-v5` and `task-card-v1`. An accent node cannot also have a tone. |
| `size` | `normal` (default) or `wide`. The later editorial profiles also accept `extra-wide`. The task profile also accepts `compact`. |
| `width` | 240–640 scene units on [width-aware profiles](#layout) |
| `iconId`, `shape`, `badge` | [Appearance fields by profile](cards.md#change-a-card) |
| `status` | `current` (default), `proposed` or `unknown` |

## Relations

Each relation requires a unique `id` and two node IDs, `from` and `to`.

| Optional field | Accepted values and behavior |
| --- | --- |
| `kind` | `flow` (default), `data`, `call` or `dependency` |
| `label`, `technology` | Up to 256 and 120 characters respectively |
| `displayLabel` | Defaults to true when at least one of the two texts is nonempty. A true value requires visible text. False keeps the semantic text in the data. |
| `details`, `detailsFormat`, `sources` | [Explanations and citations](#citations-and-relationship-text) |
| `condition` | 1–2,048 characters of supporting guard text. Put the essential condition on the visible label too. |
| `status` | `current`, `proposed` or `unknown` |
| `line` | `solid` (default), `dashed` or `dotted` |
| `colour` | `default`, `api`, `accent` or `muted` |
| `shape` | `orthogonal`, `rounded`, `straight` or `curved`. Overrides `layout.routing`. |
| `labelPosition` | `"auto"` or an object with `at` (0.1–0.9), `side` (`above`, `below`, `left` or `right`) and optional `gap` (8–24, default 8). The renderer can try nearby fractions. |
| `ports` | Optional `from` and `to` objects. Each needs `side` (`top`, `right`, `bottom` or `left`) and can set `at` (0.1–0.9, default 0.5). |
| `route` | An object containing `waypoints`, an array of 1–16 points with `x` and `y`. Requires ports at both ends. See [routing](layout.md#ports-and-bends). |

## Layout

Set `layout.mode` and use only fields from that mode. All modes accept
`routing` and, on supported profiles, `cardWidthPolicy`. Coordinates and
waypoints are finite numbers from −100,000 to 100,000.

| Mode | Fields |
| --- | --- |
| `auto` | Optional `direction` of `TB` or `LR` and up to 500 `hints`. A node hint specifies `node` and exactly one of `place`, `below` or `rightOf`. A group hint has only one of `row`, `column` or `lane` with up to 500 distinct node IDs. Declare `mainPath` at the root. |
| `grid` | `cells` maps each ID to one unique `[row, column]` with indices 0–63. Optional `gap` is `[horizontal, vertical]` with values from 24 to 240. |
| `explicit` | `positions` maps each ID to its top-left point with `x` and `y`. |

The available routing choices are `curved`, `rounded`, `straight` and
`orthogonal`. Omitting the field requests the [default routing and fallback](layout.md#default-routing-and-fallback).

The profiles `c4-modern-v2`, `editorial-v4`, `editorial-v5` and `task-card-v1`
accept the following `cardWidthPolicy` modes.

- `{"mode":"tier"}` uses the card’s size tier and accepts no caps.
- `{"mode":"fit-title"}` measures title lines and increases the width through
  320, 420, 480, 512 and 560 units up to the selected cap. Optional
  `maxWidth` and `hexagonMaxWidth` are each 320–640. They default to 560
  and 512 respectively. Explicit node widths win. `CARD_TITLE_WRAP` reports
  titles that still wrap.

## Areas

Each area needs an ID, a title of 1–256 characters and `nodes` with at most
500 distinct IDs. Include at least one direct member or child area. A node
can belong directly to only one area. Nodes outside all areas are valid.
Set `parent` to a different area ID and keep the hierarchy acyclic.

An optional `subtitle` holds up to 120 characters. Each of up to eight
`notes` has an `id` and `text` of 1–240 characters. If specified, `style` must
be `dashed` in `c4-reference-v1` and `tinted` or `outline` in other profiles.

## Page

The diagram title and optional question appear even when `page` is omitted.
A page can add an `eyebrow` of up to 120 characters and a `footer` of up to
1,024 characters.

A page has at most 16 `notes`. Each has an `id` and `text` of 1–1,024
characters. Optional `tone` is `normal` or `aside`. Choose one placement.

- Leave placement unspecified to use a page or area slot.
- Set `below` to a node ID. If specifying `area` too, the node must belong
  directly to that area.
- In grid mode, use `cell: [row, column, span]`. The span defaults to 1,
  ranges from 1 to 64 and must stay within occupied columns and grid
  bounds. A note cannot overlap another note or a card.

Set `legend` to `false` to hide it. Otherwise choose `mode` of `auto` or
`declared`. Automatic mode derives entries from visible styles. Declared
mode requires an `items` array of up to 128 entries. Each entry has an `id`,
a `label` of 1–256 characters and a `sample` object with exactly one existing
`node`, `relation` or `area` ID.

A legend’s optional `title` has 1–120 characters and its `position` is
`bottom` or `bottom-right`. Set `cardAnatomy` to a boolean or supply a
custom object with optional `title` (1–120 characters), `slots` (1–4 strings
of 1–80 characters each) and `note` (1–240 characters).

## Citations and relationship text

`sources` contains 1–16 project-relative paths in source order. Each citation
allows 1–1,024 characters and its path at most 512. Use forward slashes
and optional `:line` or `:start-end` suffixes. Line numbers are integers
from 1 to 10,000,000 in ascending order. Avoid empty, dot, parent or
whitespace-padded segments, URL syntax, percent escapes, drive prefixes,
wildcards, trailing dots and reserved device names. The importer checks
the path syntax without opening the cited file.

Unmarked `details` allow up to 4,000 characters of legacy text. Use paragraphs,
`## ` headings, `- ` lists and closed fences labeled `text` or `sh`.
Other fence labels, broken blocks, HTML and control characters fail.
With `detailsFormat: "commonmark-v1"`, supply nonblank `details` of up to
16,384 characters. Significant whitespace, emphasis, links, nested lists
and fenced code are preserved. A consumer decides how to render them.
See [details blocks](plantuml-macros.md#details-blocks) for text syntax.

## Source diagnostics

Each issue supplies a code, JSON Pointer and message. Validation reports
up to 100 issues and then adds `DIAGNOSTICS_OMITTED`. Text import has
its own [diagnostic limit](plantuml-macros.md#diagnostics).

| Code | What to check |
| --- | --- |
| `INPUT_LIMIT`, `INVALID_JSON`, `DUPLICATE_KEY`, `JSON_VALUE_REQUIRED` | Text size, nesting, plain data, valid JSON and unique keys |
| `INVALID_TYPE`, `REQUIRED_FIELD`, `UNKNOWN_FIELD`, `SOURCE_VERSION` | Object shape, required fields and schema version |
| `INVALID_ID`, `DUPLICATE_ID`, `BROKEN_REFERENCE` | Identifier syntax, uniqueness and target existence |
| `OUT_OF_RANGE`, `INVALID_VALUE`, `INVALID_TEXT`, `INVISIBLE_TEXT` | Bounds, allowed names, visible text and markup |
| `PROFILE_KIND`, `INVALID_ICON`, `INVALID_BADGE`, `TONE_CONFLICT` | Card role, profile, icon ID, badge text and incompatible styling |
| `ACCENT_REQUIRED`, `ACCENT_EXTERNAL` | A required editorial accent and its internal target |
| `INVALID_RELATION_BODY` | Unmarked details grammar |
| `INVALID_SOURCE_CITATION`, `UNSAFE_PATH`, `INVALID_RANGE` | Citation text, portable relative path and line interval |
| `LABEL_EMPTY`, `PORT_CONFLICT` | Required label text or port sides |
| `LAYOUT_COVERAGE`, `AREA_CYCLE`, `GRID_CELL_CONFLICT` | Missing, overlapping or cyclic placement and membership |
| `LAYOUT_MODE_CONFLICT`, `INVALID_READING_TREE` | Incompatible fields, conflicting hints or invalid parent edges |
| `SHAPE_ROUTE_CONFLICT`, `UNSUPPORTED_ROUTE_STYLE` | A straight relation with waypoints or a diagonal segment between orthogonal waypoints |
