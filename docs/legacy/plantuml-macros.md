---
title: "Legacy C4 and LM macros"
type: guide
status: active
updated: "2026-12-27T22:11:12Z"
source_commit: "39664c9f7da6"
update_event: "created"
context: "changes=L files=13"
description: "Look up the legacy C4 subset, directives and round-trip limits."
---

# Legacy C4 and LM macros

[Build or preview a legacy source](index.md) · [JSON schema](source-schema.md) · [Cards](cards.md) · [Layout](layout.md)

Use this reference for files read with `--mode legacy`. The parser accepts
one named diagram, a C4 include, a title and at least one node. The following
source uses automatic placement and the default `c4-reference-v1` profile.

```plantuml
@startuml shop-context
!include <C4/C4_Context>
title Shop context
Person(buyer, "Buyer", "Places an order")
System(shop, "Shop", "Accepts orders")
Rel(buyer, shop, "places an order")
@enduml
```

The [extended example](../../examples/legacy/minimal.puml) adds a question,
citations, details, a legend and explicit grid cells. Use the [native catalog](../catalog/README.md)
if the goal is to embed ordinary PlantUML in documentation.

## File structure

- Open with `@startuml <id>`. End with `@enduml` on its own line. Put each
  statement on one line. Boundary declarations end with `{` and close with
  `}` on its own line.
- Notes, footers, block comments and details can span lines. A single quote
  at the first nonblank position opens a line comment. Use `/' … '/` for
  block comments outside strings. Keep metadata comments immediately under
  the opening directive if the source needs them. Printing drops ordinary comments.
- Arguments can be positional or named. Use `$tags="api"` or `$descr="…"`
  with the macro’s own parameter names. Supply each parameter once. Quote
  text with spaces or commas. Aliases, numbers and keywords can be bare.
- The parser accepts at most 2,000,000 characters including comments, 64
  nested boundaries and 100 diagnostics. The [CLI](../../transfer/docs/contract.md#select-a-command)
  also checks the file size.

### Text encoding

Use these escapes in strings, titles, headers, footers and note text.
Statement text loses leading and trailing spaces. Raw details have separate
[whitespace rules](#details-blocks).

| Write | Text |
| --- | --- |
| `\n` | line break |
| `\\` | one backslash |
| `%chr(34)` | `"` |
| `%chr(39)` | `'` |
| `%chr(37)` | `%` |

Use single or double quotes and encode the active delimiter with `%chr`.
A backslash before anything except `n` or another backslash produces
`TEXT_ESCAPE_UNSUPPORTED`. A built-in call such as `%date()` produces
`TEXT_FUNCTION_UNSUPPORTED`. The three `%chr` calls above are the exceptions.
An ordinary percentage such as `50%` is literal.

### Preview differences

The legacy parser keeps decoded text literal. Native PlantUML can expand
it again when it renders the preview.

| Decoded text contains | PlantUML preview |
| --- | --- |
| a backslash | C4 macros turn a literal `\n` into a line break and can split text at a backslash (`"A\\nB"` draws `A\` and `B`) |
| `$` followed by a letter or `_` | substitutes a defined variable (`"$SYSTEM_BG_COLOR"` draws `#1168BD`) |
| a name followed by `(` | calls a defined function (`"DashedLine()"` draws `dashed`) |
| creole markup such as `**bold**` | renders the markup |

The importer warns with `TEXT_PREVIEW_DIFFERS` for the first three cases in
visible text. Check the native preview when labels contain these patterns.

### Includes

The parser recognizes includes by name and reads no local or remote files.
Include the required level before the first call that needs it.

| Include | Defines |
| --- | --- |
| `<C4/C4>` | `Boundary`, relations, `Lay_*`, layout and legend macros except `LAYOUT_WITH_LEGEND()`, tags |
| `<C4/C4_Context>` | the above plus `Person`, `System`, `System_Boundary`, `Enterprise_Boundary` families, `SHOW_PERSON_*`, and `LAYOUT_WITH_LEGEND()` |
| `<C4/C4_Container>` | the above plus `Container` families and `Container_Boundary` |
| `<C4/C4_Component>` | the above plus `Component` families |

Include [locus-map.puml](../../transfer/assets/locus-map.puml) **after** C4
and **before** any `LM_*` call or [closed tag](#closed-tags). Keep that
basename when changing the relative path. Ordinary C4 statements can omit it.

For compatibility, an HTTPS include ending in `C4.puml`, `C4_Context.puml`,
`C4_Container.puml` or `C4_Component.puml` declares that level during import.
Native previews use the built-in library. Other includes, variables, themes,
procedures and conditional directives fail with `PREPROCESSOR_UNSUPPORTED`.

## Identity and order

Node and area aliases match `[A-Za-z][A-Za-z0-9_]*`, with a maximum length
of 128. The names `prototype` and `constructor` are reserved. Each alias is
its object ID. Nodes, areas, relations and notes share one namespace.
Legend item IDs must be unique within the legend.

`Rel(a, b, "…")` derives the ID `a-b`. Use it once per ordered pair. Assign
an explicit `LM_Rel` ID to parallel relations or when a derived ID collides
or exceeds 128 characters. Quote IDs containing hyphens when referencing
them from another call.

Declare each endpoint before the relation, `Lay_*` hint or native note
that names it. Other metadata can refer to an object declared later.
The printer can emit explicit order statements when membership changes
the order of declarations.

| Collection | Order on import |
| --- | --- |
| `nodes` | `LM_NodeOrder("ids")` when present (every node exactly once). Otherwise declaration order |
| `areas` | `LM_AreaOrder("ids")` when present (every area exactly once). Otherwise the order in which boundary blocks open |
| area `nodes` | declaration order inside the block |
| `relations`, page notes, area notes, legend items, `sources`, hints | statement order |

## Elements and boundaries

| Macro | `kind` | `external` |
| --- | --- | --- |
| `Person` / `Person_Ext` | `person` | – / `true` |
| `System` | `system` | – |
| `System_Ext` | `external` | `true` |
| `SystemDb` / `SystemDb_Ext` | `store` | – / `true` |
| `Container`, `Component` | `container`, `component` | – |
| `Container_Ext`, `Component_Ext` | `container`, `component` | `true` |
| `ContainerDb`, `ComponentDb` and their `_Ext` forms | `store` | – / `true` |

For every element, `$alias` names the node, `$label` sets its title and
`$descr` sets its visible body. Person and system macros accept `$type`
for the role tag. Container and component macros accept `$techn` for the
technology. Use `LM_Tag` on a node without an explicit `$type`. Use `LM_Technology`
for person and system families. Setting a field twice triggers `LM_DUPLICATE`.

`$link` contributes one source when it is a [portable citation](source-schema.md#citations-and-relationship-text).
Other links produce `LINK_IGNORED`. The renderer takes its appearance from
the profile and ignores `$sprite` and `$baseShape`. Queue macros are unsupported.

`Boundary`, `System_Boundary`, `Container_Boundary` and `Enterprise_Boundary`
create areas. The alias, label and description supply the ID, title and
subtitle. A nested boundary sets `parent`. Only nodes declared directly
inside the block become direct members. Relations, notes and metadata inside
the block do not change membership. Use `LM_AreaNote` for an area note.

## Relations

| Statement | Meaning |
| --- | --- |
| `Rel(from, to, label, techn)` | Relation `from-to`. |
| `Rel_D`, `Rel_U`, `Rel_L`, `Rel_R` and `Rel_Down`, `Rel_Up`, `Rel_Left`, `Rel_Right` | The same relation plus a direction hint ([Layout](#layout)). |
| `Rel_Neighbor` | Same as `Rel_R`. |
| `LM_Rel(id, from, to, label, techn, tags, dir)` | Relation with an explicit ID. `dir` is `D`, `U`, `L`, `R`, or empty. |

Use node aliases for both ends. The label may be empty. The optional
technology occupies its own line. On a standard `Rel` call, `$link` accepts
the same citations as on nodes. Use `LM_Sources` for an explicit `LM_Rel` ID. Put supporting text in `LM_Details`. A relation
`$descr` is invalid. Replace `BiRel` and `Rel_Back` with one or two explicit
forward declarations that preserve the actual direction.

## Closed tags

Combine tags using `+`, for example `$tags="api+async"`. The `async` tag
only styles a dashed line. State any delivery or ordering guarantee
explicitly in the description.

| Tag | On | Field |
| --- | --- | --- |
| `accent` | node | `accent` (at most one internal editorial node) |
| `accent`, `api`, `muted` | relation | `colour` |
| `async`, `dashed` | relation | `line: "dashed"` |
| `dotted` | relation | `line: "dotted"` |
| `data`, `call`, `dependency` | relation | `kind` |
| `nolabel` | relation | `displayLabel: false` |
| `external` | node | `external: true` |
| `library`, `artifact` | container or component node | `kind` |
| `compact` | node in `task-card-v1` | `size: "compact"` (420 units) |
| `wide` | node | `size: "wide"` |
| `extra-wide` | node in `editorial-v2` through `editorial-v5` | `size: "extra-wide"` (420 units in v2–v4 and 520 in v5) |
| `proposed`, `unknown` | node, relation | `status` |
| `dashed` | area | `style` in `c4-reference-v1` |
| `tinted`, `outline` | area | `style` in other profiles |

Two tags setting the same field conflict. Unknown tags cause `TAG_IGNORED`.
Calls such as `AddElementTag`, `AddRelTag`, `AddBoundaryTag`,
`UpdateElementStyle`, `UpdateRelStyle` and `UpdateBoundaryStyle` require
valid arguments but do not extend this vocabulary. The importer reports
`PLANTUML_STYLE_IGNORED` for them.

## Diagram statements

| Statement | Field |
| --- | --- |
| `title <text>` | `title` (required, `TITLE_MISSING`) |
| `header <text>` | `page.eyebrow` |
| `footer <text>` or a `footer … end footer` block | `page.footer` |
| `LM_Question(text)` | optional `question`. If present, supply nonempty text |
| `LM_Language(code)` | `language` accepts `en` (default) or `ru` |
| `LM_Profile(id)` | `profile` accepts `c4-reference-v1` (default), `editorial-v1`, `editorial-v2`, `editorial-v3`, `editorial-v4`, `editorial-v5`, `c4-modern-v1`, `c4-modern-v2` or `task-card-v1`. Exact IDs only |

Use at most one title, header, footer, direction, `skinparam linetype` and
legend directive. The importer ignores appearance instructions such as
`caption`, `hide`, other `skinparam` settings, person style macros,
`HIDE_STEREOTYPE()`, `LAYOUT_AS_SKETCH()` and `Lay_Distance` with a warning.
A literal `legend … endlegend` block triggers `LEGEND_BLOCK_IGNORED`.

### Notes and legend

A native note attached to node `x` becomes the page note `x-note` below
that node. A different requested side produces `NOTE_PLACED_BELOW`.
Use `LM_Note` to give another note its own ID and placement.

| Source | `page.legend` |
| --- | --- |
| any `LM_LegendItem` | `mode: "declared"` with those items |
| `LM_Legend(…, $mode="declared")` without items | `mode: "declared"`, `items: []` |
| a legend directive or `LM_Legend(…)` | `mode: "auto"` |
| none of these | `false` |

Use one of `SHOW_LEGEND()`, `SHOW_FLOATING_LEGEND()` or
`LAYOUT_WITH_LEGEND()` to request a native legend. A declared legend
can include `SHOW_LEGEND()` to make its preview visible too. Do not
combine authored items and `$mode="auto"`. A JSON source with no legend
setting defaults to automatic generation.

## Layout

| Calls present | `layout.mode` | Rule |
| --- | --- | --- |
| `LM_Cell` | `grid` | Every node has exactly one cell (`GRID_CELL_MISSING`). `LM_GridGap(x, y)` sets `gap`. |
| `LM_Position` | `explicit` | Every node has exactly one position (`POSITION_MISSING`). |
| neither | `auto` | Direction and hints below. |

Choose only one placement mode. Automatic layout uses `LAYOUT_TOP_DOWN()`
for `TB`, and `LAYOUT_LEFT_RIGHT()` or `LAYOUT_LANDSCAPE()` for `LR`.
When no direction is declared, a main path selects `LR`. Other graphs
default to `TB`.

| Statement | Automatic placement hint |
| --- | --- |
| `Rel_D(a, b, "…")` or `Lay_D(a, b)` | `b` below `a` |
| `Rel_U(a, b, "…")` or `Lay_U(a, b)` | `a` below `b` |
| `Rel_R(a, b, "…")`, `Rel_Neighbor(a, b, "…")` or `Lay_R(a, b)` | `b` right of `a` |
| `Rel_L(a, b, "…")` or `Lay_L(a, b)` | `a` right of `b` |

In grid and explicit modes the suffixes have no placement effect.
Other automatic hints produce `LAYOUT_HINT_IGNORED`. See
[placement and the main path](layout.md#declared-main-reading-path).

| Source | Shape |
| --- | --- |
| `skinparam linetype ortho` | orthogonal |
| `skinparam linetype polyline` | straight |
| No explicit routing | curved |
| `LM_LineShape(shape)` with `orthogonal`, `rounded`, `straight`, or `curved` | the default for every relation. Overrides `linetype` |
| `LM_Shape(rel, shape)` | one relation |

A per-relation shape overrides the global choice. `LM_LineShape` takes
priority over `linetype` regardless of statement order. See
[default routing and fallback](layout.md#default-routing-and-fallback).

## Extension reference

The [compatibility include](../../transfer/assets/locus-map.puml) declares
these procedures. Use a quoted space-separated list for `ids`. In the table,
`node` means the element ID and `rel` means the relation ID. For named
arguments, use the exact names in the include.

| Call | Field | Repeat |
| --- | --- | --- |
| `LM_Question(text)` | `question` | once |
| `LM_MainPath(ids)` | `mainPath`, a space-separated list of distinct node IDs in reading order | once |
| `LM_Language(code)` | `language` | once |
| `LM_Icon(node, iconId)` | A [bundled icon ID](cards.md#change-a-card) on a supported card profile | once per node |
| `LM_NodeShape(node, shape)` | A [role-compatible card outline](cards.md#change-a-card) | once per node |
| `LM_Badge(node, text)` | A trimmed single-line badge of 1–24 characters | once per node |
| `LM_Decision(node)` | Marks an internal `Component` as a decision in either modern C4 profile or `editorial-v3` through `editorial-v5`. | once per node |
| `LM_Tone(node, tone)` | `tone` accepts `negative`, `caution` or `positive` in `editorial-v2` through `editorial-v5` and `task-card-v1`. The legacy card layout renders this tone. | once per node |
| `LM_Profile(id)` | `profile` | once |
| `LM_NodeOrder(ids)`, `LM_AreaOrder(ids)` | order of `nodes`, `areas`. `ids` is one space-separated string | once |
| `LM_Rel(id, from, to, label, techn, tags, dir)` | relation with an explicit ID | – |
| `LM_Outcome(node, text)` | `outcome`, a separate expected-result row in `task-card-v1` | once per node |
| `LM_Tag(node, text)` | `tag`. `""` → `null` (no tag) | once per node |
| `LM_Technology(node, text)` | `technology` for person and system families | once per node |
| `LM_Details(id, text)` | legacy node or relation `details` | repeatable. Calls join as paragraphs (`\n\n`) |
| `/' LM_Details(id)` … `'/` | legacy details block | repeatable. Joins like the call |
| `LM_Details(id) <<DELIMITER` … `DELIMITER` | literal `details` and `detailsFormat: "commonmark-v1"` | repeatable. Cannot mix with legacy details on the same target |
| `LM_Sources(id, source, …)` | `sources`, up to 16 per call | repeatable. At most 16 in total |
| `LM_Condition(rel, text)` | relation `condition` | once per relation |
| `LM_Cell(node, row, column)` | `layout.cells` | once per node |
| `LM_GridGap(x, y)` | `layout.gap` | once |
| `LM_Position(node, x, y)` | `layout.positions` | once per node |
| `LM_Row(ids)`, `LM_Column(ids)`, `LM_Lane(ids)` | auto hints | repeatable |
| `LM_Place(node, side)` | auto `place` hint | repeatable |
| `LM_LineShape(shape)` | default relation shape | once |
| `LM_Shape(rel, shape)` | relation shape | once per relation |
| `LM_Ports(rel, from, to)` | `ports`. Each value is `"<side>"` or `"<side> <at>"`, `""` for none | once per relation |
| `LM_LabelAt(rel, at, side, gap)` | `labelPosition`. `gap` optional | once per relation |
| `LM_Route(rel, points)` | `route.waypoints`. `points` is `"x,y x,y …"` | once per relation |
| `LM_Note(id, text, $place, $area, $tone)` | `page.notes`. `$place` is `""`, `"below:<node>"`, or `"cell:<row>,<column>[,<span>]"` | – |
| `LM_AreaNote(area, id, text)` | area `notes` | – |
| `LM_Legend(title, position, $mode, $cardAnatomy)` | `legend` title, position, mode, and optional boolean `$cardAnatomy` | once |
| `LM_LegendItem(id, label, sample)` | declared legend item. `sample` is `"node:<id>"`, `"relation:<id>"`, or `"area:<id>"` | – |

### Details blocks

Use a delimiter for literal CommonMark on a node or relation. In the [example](#example), replace the quoted `LM_Details(api, …)` call
with this block to preserve nested Markdown.

````plantuml
LM_Details(api) <<MARKDOWN
Owns the order state and **validates** each request.

1. Read the cart.
   - Keep the original item order.
2. Store the result.

```python
path.split('/')
```
MARKDOWN
````

The delimiter must match `[A-Za-z_][A-Za-z0-9_]*`. Choose one absent from
the complete lines of the content. Close it alone on a line with the
same case and no indentation or trailing spaces. The parser excludes the
two framing line breaks. It preserves body whitespace, blank lines, tabs,
backslashes, quotes, nested lists, fences and literal directives.

Raw blocks set `detailsFormat: "commonmark-v1"`. The combined value must
contain visible text and fit in 16,384 characters. Repeated fragments join
in source order with two newlines. Mixing raw and legacy details for one
target fails with `DETAILS_FORMAT_CONFLICT`.

An older `LM_Details(id, text)` call uses quoted string escapes. The older
`/' LM_Details(id)` comment form requires the opening and closing markers
on separate lines. Its body cannot contain `'/`. Import removes common
indentation, trailing spaces and outer blank lines and leaves escapes
literal. Both older forms use the [4,000-character details grammar](source-schema.md#citations-and-relationship-text).
In [ordinary transfer](../transfer/index.md#attach-details-and-sources)
the comment form has a different binding and whitespace contract.

## Diagnostics

`parsePlantumlSource(text, { sourcePath })` returns `source`, `diagnostics`
and `locations`. The last field maps JSON Pointers to source positions.
A failure throws `DrawSourceError` with code `DRAW_SOURCE_FAILED` and
a diagnostics array. After parsing, the shared validator checks the
[JSON schema](source-schema.md#source-diagnostics). The importer maps
schema diagnostics back to their source lines.

| Code | Kind | Cause |
| --- | --- | --- |
| `INPUT_LIMIT` | error | Input or nesting limit exceeded |
| `DIAGRAM_ID_MISSING`, `DIAGRAM_END_MISSING`, `MULTIPLE_DIAGRAMS` | error | Missing or repeated diagram delimiters |
| `SYNTAX_UNTERMINATED`, `SYNTAX_UNBALANCED` | error | Unclosed or unmatched string, comment, block, or parenthesis |
| `TEXT_ESCAPE_UNSUPPORTED`, `TEXT_FUNCTION_UNSUPPORTED` | error | Backslash escape or `%` call outside the text encoding |
| `C4_INCLUDE_MISSING`, `C4_INCLUDE_INSUFFICIENT` | error | No C4 include, or a macro its level does not define |
| `LM_INCLUDE_MISSING`, `LM_INCLUDE_ORDER` | error | Extension include absent or before the C4 include |
| `PREPROCESSOR_UNSUPPORTED` | error | Preprocessor directive or unknown include |
| `STATEMENT_UNSUPPORTED`, `STATEMENT_DUPLICATE` | error | Unknown statement or macro. Repeated once-only statement |
| `TITLE_MISSING` | error | Required title absent. Question omission is allowed |
| `ELEMENT_UNSUPPORTED` | error | Queue macro |
| `RELATION_FORM_UNSUPPORTED` | error | `BiRel`, `Rel_Back` |
| `RELATION_DESCR_UNSUPPORTED` | error | `$descr` on a relation |
| `RELATION_ENDPOINT_NOT_NODE` | error | Relation or `Lay_*` endpoint is an area |
| `ARGUMENT_INVALID` | error | Wrong argument count, unknown or duplicate argument, unquoted text |
| `ALIAS_INVALID`, `ALIAS_UNKNOWN` | error | Malformed or undeclared alias |
| `RELATION_ID_REQUIRED`, `RELATION_ID_COLLISION`, `RELATION_ID_TOO_LONG`, `NOTE_ID_REQUIRED` | error | Ambiguous, colliding, or overlong derived ID |
| `TAG_CONFLICT`, `TAG_NOT_ALLOWED` | error | Tags contradict or do not fit the macro |
| `GRID_CELL_MISSING`, `POSITION_MISSING`, `LAYOUT_MODE_CONFLICT` | error | Incomplete or mixed placement |
| `LINE_SHAPE_UNSUPPORTED` | error | Unknown global line shape |
| `LM_TARGET_UNKNOWN`, `LM_DUPLICATE`, `LEGEND_MODE_CONFLICT` | error | Bad or contradictory extension call |
| `DETAILS_BLOCK_INVALID` | error | Legacy details block not alone on its lines, empty, or outside the diagram |
| `DETAILS_FORMAT_CONFLICT` | error | Raw CommonMark and legacy details address the same target |
| `DETAILS_REPEATS_CANVAS` | warning | PUML details repeat visible copy. JSON validation accepts repetition without a warning layer |
| `TAG_IGNORED`, `LINK_IGNORED` | warning | Unknown tag or link outside the citation syntax |
| `PLANTUML_STYLE_IGNORED`, `LEGEND_BLOCK_IGNORED` | warning | PlantUML-only presentation |
| `LAYOUT_HINT_IGNORED` | warning | Auto hint in grid or explicit mode |
| `NOTE_PLACED_BELOW` | warning | Native note side other than bottom |
| `TEXT_PREVIEW_DIFFERS` | warning | Drawn text that PlantUML expands differently |
| `DESCR_LOOKS_LIKE_PATH` | warning | A card `$descr` that is a file path instead of a responsibility phrase |
| `DIAGNOSTICS_TRUNCATED` | – | More than 100 diagnostics |

## Printing back

Use [the package’s source API](../../transfer/README.md#use-the-nodejs-api)
from `@locus-forge/locus-draw-puml-transfer/source`.
`printPlantumlSource(source)` validates the input first. It writes a named
diagram, `!include <C4/C4_Component>`, `!include artifacts/locus-map.puml`,
then the diagram settings, declarations, relations, details, layout and
legend. A consumer rendering this text must provide the compatibility file
at that relative path.

- A relation with ID `from-to` uses `Rel`. Other IDs require `LM_Rel`.
- An external system uses `System_Ext`. Each area uses `Boundary` with its
  direct members inside. Explicit order lists preserve the original arrays
  when declarations need to move.
- Directional hints use `Lay_*` or the matching `LM_*` call. Orthogonal
  and rounded routing print `skinparam linetype ortho`. Rounded adds
  `LM_LineShape(rounded)`. Straight prints `skinparam linetype polyline`.
  Explicit curves use `LM_LineShape(curved)`. Missing routing remains absent.
  Each explicit relation shape prints independently.
- Raw CommonMark uses `MARKDOWN` or the first unused complete line from
  `MARKDOWN_2` onward. Older multiline details print as comments only when
  they parse back unchanged. Other details use a quoted call.
- The printer omits default `c4-reference-v1` and `en` settings. It uses
  [text escapes](#text-encoding) for quoted fields.

Node and area IDs must be valid aliases. Titles, eyebrows and footers cannot
have outer whitespace. Keep `readingTree`, `node.width`, `layout.cardWidthPolicy`
and object-valued `page.legend.cardAnatomy` in JSON. These fields have no
lossless macro representation and cause `TEXT_NOT_REPRESENTABLE`. The result
must still fit the parser’s 2,000,000-character limit.

Compare the parsed data after printing, including array order, details
format, main-path direction and explicit routing. Ordinary comments,
discarded presentation and statement order can change.
`printPlantumlPreview(source)` omits details and JSON-only options to
produce a graph for native rendering.

## Example

Copy [locus-map.puml](../../transfer/assets/locus-map.puml) beside this
example before running native PlantUML. The citation illustrates the
syntax. Replace it with evidence from the target project.

```plantuml
@startuml shop-order
!include <C4/C4_Container>
!include locus-map.puml
LM_Language(en)
LM_Question("How does an order travel from buyer to payment?")
title Shop checkout

Person(buyer, "Buyer", "Places an order")
System_Boundary(shop, "Shop") {
  Container(api, "Orders API", "Node.js", "Validates and stores an order")
  ContainerDb(db, "Orders database", "PostgreSQL")
}
System_Ext(pay, "Payment gateway")

Rel_R(buyer, api, "places an order", "HTTPS")
Rel_D(api, db, "stores an order")
Rel_R(api, pay, "requests payment", "HTTPS", $tags="api+async")
LM_Details(api, "Checks stock and price, then stores the order with payment pending.")
LM_Sources(api, "src/orders/api.js:12-48")
SHOW_LEGEND()
@enduml
```

The three direction hints place `api` right of `buyer`, `db` below `api`
and `pay` right of `api` in automatic mode. The relation IDs are
`buyer-api`, `api-db` and `api-pay`.
