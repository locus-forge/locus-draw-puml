---
title: "Legacy cards and descriptions"
type: guide
status: active
updated: "2026-12-27T22:11:12Z"
source_commit: "39664c9f7da6"
update_event: "created"
context: "changes=L files=13"
description: "Apply profiles, labels, node shapes and details to legacy cards."
---

# Legacy cards and descriptions

[Legacy builds](index.md) · [Node fields](source-schema.md#nodes) · [Layout](layout.md)

## Profiles

Preserve the saved profile when reproducing a diagram. It controls typography,
dimensions, role symbols and padding. A change can move labels and connector
ends. The text reader assumes `c4-reference-v1` when `LM_Profile` is absent.
JSON always requires a `profile`.

| Profile | What to expect |
| --- | --- |
| [`c4-reference-v1`](../../examples/profiles/c4-reference-v1.puml) | Centered role, title, technology and responsibility. People have a silhouette, stores a cylinder and boundaries a dashed outline. Normal cards are 264 units wide and wide cards 320. |
| [`c4-modern-v1`](../../examples/profiles/c4-modern-v1.puml) | Tinted roles and card appearance overrides |
| [`c4-modern-v2`](../../examples/profiles/c4-modern-v2.puml) | Title first, with role and technology together below it |
| [`editorial-v1`](../../examples/routing/fork-auto.puml) | One internal accent node is required. |
| [`editorial-v2`](../../examples/profiles/editorial-v2.puml), [`editorial-v3`](../../examples/profiles/editorial-v3.puml), [`editorial-v4`](../../examples/profiles/editorial-v4.puml) | An optional accent and a 420-unit extra-wide tier. Version 3 adds decisions and version 4 leads with the title. |
| [`editorial-v5`](../../examples/legacy/transfer-workflow.puml) | Action-led workflow cards with widths of 320, 420 or 520 units. A badge gets its own row below the title. |
| `task-card-v1` | Put the identifier and status above the full title. Add a summary and optional outcome below it. Compact cards use 420 units. Normal and wide cards use 800. |

Test the longest title and body at the target reading width. For wider
titles, use a supported size tier or the [JSON width controls](source-schema.md#layout).
Check `CARD_TITLE_WRAP` after the change. A different width can alter the
space for every route in that column.

## Change a card

The two modern C4 profiles and `editorial-v2` through `editorial-v5` support
the following fields. Keep a built-in shape unless an override helps the
reader distinguish roles. Omitted fields retain the profile defaults.

| JSON field | Text call | Rule |
| --- | --- | --- |
| `iconId` | `LM_Icon(checkout, "arch_git_repository_03-08")` | Use an exact ID from the installed icon catalog. |
| `shape` | `LM_NodeShape(report, "document")` | Use `card` on any node, `cylinder` on a store, `document` on an artifact or `hexagon` on a decision or component. |
| `badge` | `LM_Badge(report, "report.json")` | One trimmed line of 1–24 characters. Shorten it or widen the card if the renderer reports `CARD_TEXT_OVERFLOW`. |

To look up an icon, run this command from the repository root after
installing the transfer package’s dependencies.

```sh
(
  cd transfer
  node --input-type=module <<'JS'
import { searchAssets } from "@locus-forge/locus-draw";
console.log(searchAssets("git repository").map(({ id }) => id));
JS
)
```

An outline changes appearance only. Use `LM_Decision` on an internal
component when its semantic role is a decision. Use `LM_Shape` for connector
routing. In the [appearance example](../../examples/profiles/node-appearance.puml),
the verification component uses a hexagon and the report uses a document
outline. Compare the [PNG](../../examples/profiles/node-appearance.png)
with the [editable scene](../../examples/profiles/node-appearance.excalidraw).
The icon and badge should move with their card.

## Write the visible text

Use a recognizable label for each node and an action with an object for
each relation. Keep the branch condition visible if it affects what the
reader should do. A separate `LM_Condition` supplies the complete guard to
the consuming application.

| Text | Purpose |
| --- | --- |
| `LM_Tag` or `$type` | Role or type. Use uppercase tags on editorial profiles. |
| `$techn` or `LM_Technology` | A relevant package, implementation or protocol |
| `$descr` | One responsibility or short bullet lines separated with `\n` and prefixed with `• `. A path in this field can trigger `DESCR_LOOKS_LIKE_PATH`. |
| `LM_Outcome` | Expected result of a task card |
| `LM_LegendItem` | Key based on an existing node, area or relation |

## Attach supporting details

Explain ownership and failure behavior where they affect the reader’s
decision. For a relation, identify the trigger, payload and consequence.
The [shop example](../../examples/legacy/c4.puml) keeps the calls short
and explains the payment callback in its details.

The following fragment can replace the quoted details on `orders` in that
example. Use a single details format for each target.

```plantuml
LM_Details(orders) <<MARKDOWN
Owns the order state and writes the `orders` table.

- Delegates charging to Payments.
- Keeps an order pending until confirmation arrives.
MARKDOWN
```

The [language reference](plantuml-macros.md#details-blocks) explains how
whitespace, legacy comments and repeated fragments work. Put portable
references in `LM_Sources` and verify them against the actual project.
The example paths illustrate syntax. Details and citations remain in
`source.map.json` for a consumer that can display them.
