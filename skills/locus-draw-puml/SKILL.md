---
name: locus-draw-puml
description: "Write, edit and check native PlantUML for documentation. Use for an explicit PlantUML request, a .puml file or a PlantUML block, including edits to existing diagrams. A generic C4, UML or sequence request alone does not select this skill. Also use when pairing a clean .puml diagram with a declarative .notes.mjs companion to export interactive HTML."
---

# Locus Draw PUML

Produce source that renders directly in the reader's documentation. Preserve the
meaning of the diagram when moving between formats. This directory works on its own.

## Instructions

1. **Check the request and host.** Start with the supplied file or question, then inspect the target document, nearby examples and available evidence.
   Identify the reader, the fact to explain and any required layout, fence, includes or renderer version.
   - **Read** For host differences or image fallback → [Authoring for documentation](references/authoring.md) → choose a compatible form.
   - **Result** An explicit PlantUML task or existing PlantUML source, a question and a destination.
   - **Next** Stop for other formats or a generic diagram request. Answer a syntax-only question directly. Ask only for missing facts that block the task. Otherwise go to 2.

2. **Choose the view before the syntax.** For an edit, retain the supplied scope and style unless asked to change them. For a new view, choose one boundary or scenario.
   - **Read** For C4, sequence or class work → [View selection and review](references/architecture.md) → select a level, identify owners and check related views.
   - **Read** For one system and its neighbors → [C4 context](references/types/c4-context.md) → identify people and systems.
   - **Read** For applications and data stores → [C4 containers](references/types/c4-container.md) → locate runtime boundaries.
   - **Read** For one container → [C4 components](references/types/c4-component.md) → locate responsibilities and external effects.
   - **Read** For implementation of one component → [C4 Code](references/types/c4-code.md) → select the few relevant code elements.
   - **Read** For one C4 scenario → [C4 Dynamic](references/types/c4-dynamic.md) → reuse static participants and show outcomes.
   - **Read** For messages over time → [Sequence](references/types/sequence.md) → trace calls, replies and asynchronous sends.
   - **Read** For types and ownership → [UML class](references/types/uml-class.md) → check operations and relationship ends.
   - **Read** For other questions → [Example index](references/index.md) → open the matching guide, such as a flowchart or state machine.
   - **Result** One relevant starter or complete source and the facts to replace.
   - **Next** Go to 3 for authoring or 4 for a review of existing source.

3. **Write portable source.** Replace sample facts with verified names, actions, states and data. Keep aliases stable when labels change.
   Follow the document's language. For a new directed view, read down from entry to outcome or left to right when clearer.
   - **Read** When changing a component or rearranging branches → [Authoring for documentation](references/authoring.md) → trace existing routes and proposed changes.
   - **Read** Only when interactive HTML or clickable notes are requested for a `.puml` diagram → [Interactive HTML & companion notes](references/interactive-html.md) → keep the `.puml` 100% clean (zero `LM_*` tags) and author a sidecar `.notes.mjs`.
   - **Gate** Keep private inputs local. Preserve existing extensions for their own importer. Never require Map tags, an external renderer service or a converter for native diagrams.
   - **Result** UTF-8 source with matching opening and closing directives, including specialized forms such as `@startdot` and `@startgantt`.
   - **Next** Go to 4 with the exact source to deliver.

4. **Render and review.** Run the local check below. Inspect the actual diagram at the intended width and run the document build when available.
   - **Read** For C4, sequence or class work → [View selection and review](references/architecture.md) → check the export, source and any related views.
   - **Gate** A successful process can still produce Graphviz error text or an error image. Check the output before claiming it works.
   - **Result** Observed rendering, reading and integration results, with any unverified facts or limits.
   - **Next** Deliver the result or report review findings without editing. For a repair, revisit 2 or 3 and recheck. After two failed attempts, report the remaining obstacle.

## Check a file

Run in the directory containing the finished source.

```sh
plantuml -version
plantuml -charset UTF-8 -failfast2 -tpng diagram.puml
```

## Output

Return the file or embed the complete source in a `plantuml` fence when the host accepts it.
Identify any missing renderer, unsupported syntax, unreadable detail or untested host.
For a review, locate each issue in the source and explain what a reader could infer from the image.
