# Authoring for documentation

## Fit the host

Follow a working example in the target document. Some renderers add the opening
and closing directives themselves. Keep the complete file for local checks and
remove wrappers from the embedded copy only when the host requires that.

A host that accepts complete source can render this Markdown block.

````markdown
```plantuml
@startuml
participant Client
participant API
Client -> API : Reserve seat
API --> Client : Reservation number
@enduml
```
````

When the host only displays code, keep the source beside a locally rendered
image and link both from the document. Choose a format the host accepts.

```sh
plantuml -charset UTF-8 -failfast2 -tsvg diagram.puml
```

```markdown
![The client reserves a seat and gets a reservation number.](diagram.svg)

[Edit the PlantUML source](diagram.puml)
```

Use descriptive alternative text. Avoid remote includes or public rendering
services for private material. The bundled examples use self-contained source
or PlantUML’s built-in C4 library.

## Check the notation

The [example index](index.md) links to complete files and smaller starters.
Both run with PlantUML 1.2026.6 and Graphviz. Test against the version used by
the documentation build, especially for the chart syntax.

| Opening directive | Best fit | Check before embedding |
| --- | --- | --- |
| `@startuml` | Sequence, class, activity, C4, state or component diagrams | Some graph layouts need Graphviz. For C4, keep the matching built-in include such as `!include <C4/C4_Context>`. |
| `@startgantt` | Calendar intervals and milestones | Verify project start, duration units and non-working days. |
| `@startmindmap` | A topic with branches on both sides | Put `left side` before the first branch on the left. Check the longest leaf at page width. |
| `@startsalt` | Matrices, story maps and boards | Keep the same number of columns per row. Preserve short labels and explicit missing values. |
| `@startdot` | Layouts that require DOT attributes or explicit coordinates | Install Graphviz. The treemap, Venn diagram and Wardley map use `patchwork`, `neato` and `nop2` respectively. |
| `@startchart` | Bars, lines and scatter plots | Check axis units, gaps, scale and category order against the input data. |

## Make the result readable

- Start with one statement the diagram should support. Choose the smallest
  useful view and use the terms already present in the documentation.
- Keep aliases independent of visible labels. Give a shared service one alias
  and route its incoming calls to that service.
- Name interfaces with a verb and object. Add the protocol when it distinguishes
  the calls. On data flows, name the payload. On a retry path, name the condition.
- For C4, check relationship contrast on the document background. The complete
  examples set `UpdateRelStyle("#000000", "#52647A")` after the built-in include.
- If a page scales the diagram below reading size, shorten labels or split by
  responsibility. A system overview can link to a separate sequence for one
  request. Keep each stage of a multi-part example independently renderable.
- Rebuild in an empty output directory when investigating a stale preview.
  Compare against the current source and verify the rendered image at the
  width where readers will see it.
