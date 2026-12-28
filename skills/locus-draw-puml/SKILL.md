---
name: locus-draw-puml
description: "Write, edit and check native PlantUML for documentation. Use only when the user explicitly requests PlantUML, a .puml file or a PlantUML code block, or when editing an existing PlantUML diagram."
---

# Locus Draw PUML

Produce a diagram the documentation host can render directly. A request for a
UML class, C4 or sequence diagram alone does not select this skill.

1. Check the target document for an existing fence, include convention and
   PlantUML version. Identify the question the diagram must answer and verify
   the names, interfaces, states or data against the source material.
2. Pick one [example by question](references/index.md). For common requests,
   go straight to [sequence](references/types/sequence.md),
   [C4 context](references/types/c4-context.md),
   [C4 components](references/types/c4-component.md),
   [class](references/types/uml-class.md),
   [flowchart](references/types/branching-process.md) or
   [state machine](references/types/state-machine.md).
3. Start with that guide’s small example or copy its complete source. Replace
   all sample facts. Keep stable aliases, match the document’s language and
   split unrelated questions into separate views. Preserve a supplied layout.
   For a new directed view, follow the main path down from entry to outcome.
   Use left to right when clearer or requested. For a component change,
   [trace the affected paths](references/authoring.md) before placing branches.
4. Save UTF-8 source with its original matching start and end directives.
   Follow the host’s convention for embedded diagrams. For a Markdown host
   that accepts complete PlantUML files, use a `plantuml` fence containing the
   whole source. Preserve `@startdot`, `@startgantt` and other specialized forms.
5. Check the exact source locally and inspect the preview. Use the document
   build too when available. Report any missing renderer, unsupported syntax
   or unverified host integration.

## Check a file

Run in the directory containing the finished source.

```sh
plantuml -version
plantuml -charset UTF-8 -failfast2 -tpng diagram.puml
```

Open `diagram.png` and trace the path, branch labels and arrow directions at
the intended reading width. The output must be an actual diagram. Some
Graphviz errors produce text or an error image even when the process succeeds.

For host compatibility, Markdown fences, Graphviz, styles and diagrams that
need more space, see [Authoring for documentation](references/authoring.md).
