# Authoring for documentation

## Fit the host

Follow a working example in the target document. Some renderers add the opening
and closing directives themselves. Keep the complete file for local checks and
remove wrappers from the embedded copy only when the host requires that.

For a Markdown host that accepts complete diagrams, copy the
[reservation starter](types/sequence.md) including its `plantuml` fence.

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

## Choose a C4 or UML view

Use [view selection and review](architecture.md) to match a reader's
question to one boundary or scenario. Keep the same roles and operations
across diagrams. Check who sends a message, which outcome the note
describes and whether the standalone image explains its symbols.

## Choose a reading direction

Preserve a supplied composition and any requested order, page limits or
meaningful axes such as owners and dates. For a new directed view, identify
the trigger and outcome first. Start at the top and advance down the page.
Use left to right when it makes the path easier to follow. A static inventory
only needs the documented dependencies.

Keep branches near the decision or join and helpers beside their callers.
Send replies and retries to their actual recipients. Follow each decision
to the actor who applies it. If a reader has to double back to find the next
forward step, adjust the branch and render again. On a scrollable page, allow
a long path to extend beyond one screen at reading size.

## Change a C4 component view

1. Trace the affected routes in the current diagram and code. Include other
   entries that share a decision, state owner or external effect.
2. Place the changed handoff first, connecting its trigger to the action it
   enables. Show who receives a verdict, how a result returns and who records
   it. Label required ordering explicitly, such as “notify after saving”.
3. Add existing alternatives at their real branches and joins. Keep one alias
   per shared component. Mark proposed components and links, including new
   links between existing parts. Identify any assumptions about ownership.
4. Give peer components, including proposed ones, equal rectangular frames.
   Fit the longest necessary label, keep the same number of text lines and
   give branches their own space. The [component example](types/c4-component.md)
   sets a minimum width. Check the rendered widths and heights after any
   change to the labels, font or renderer.
5. Hide the proposed changes and trace the current routes again. Restore
   them and follow the new handoff to its effect without reversing direction.

## Make the result readable

- Start with one statement the diagram should support. Choose the smallest
  useful view and use the terms already present in the documentation.
- Keep aliases independent of visible labels. Give a shared service one alias
  and route its incoming calls to that service.
- Label calls with a verb and object. Include the protocol between containers.
  On data flows, name the payload. On a retry path, name the condition.
- For C4, check relationship contrast on the document background. The complete
  examples set `UpdateRelStyle("#000000", "#52647A")` after the built-in include.
  For a custom text legend, set `LegendFontColor` and `LegendBackgroundColor`
  there too. The library's white text can disappear on a white page.
- If a page scales the diagram below reading size, shorten labels or split by
  responsibility. A system overview can link to a separate sequence for one
  request. Keep each stage of a multi-part example independently renderable.
- Rebuild in an empty output directory when investigating a stale preview.
  Compare against the current source and verify the rendered image at the
  width where readers will see it.
