# Locus Draw PUML

Copy a PlantUML diagram into documentation, adapt its labels and check it
with the renderer your readers use. This checkout pairs 51 diagrams with native
previews, short starters and line-by-line notes. Browse the
[online gallery](https://locus-forge.github.io/locus-draw-puml/).
Download the [offline gallery](https://github.com/locus-forge/locus-draw-puml/releases/latest/download/index.html) or [browse the examples in Markdown](skills/locus-draw-puml/references/index.md).

[Authoring skill](skills/locus-draw-puml/SKILL.md) · [Documentation](docs/index.md) · [Editable examples](examples/README.md)

## Choose a C4 or UML diagram

Use the [offline guide](skills/locus-draw-puml/references/architecture.md) to choose a view
and review a standalone export. Follow the [permit context](skills/locus-draw-puml/references/types/c4-context.md)
into a [dynamic scenario](skills/locus-draw-puml/references/types/c4-dynamic.md) with a rejected request
and concurrent work. Open a [worker component](skills/locus-draw-puml/references/types/c4-component.md)
to see a [proposed class design](skills/locus-draw-puml/references/types/c4-code.md).
Use PlantUML with its standard library and Graphviz for the static views.

## Add a diagram to a document

For a documentation host that accepts complete diagrams in a `plantuml`
fence, start with this exchange.

````markdown
```plantuml
@startuml
title Sequence · Reserve a seat
hide footbox
participant "Client" as client
participant "Reservation API" as reservation_api
client -> reservation_api : Reserve seat
reservation_api --> client : Reservation number
legend
Solid arrow = call  ·  Dashed arrow = reply
Vertical dashes = lifeline
API = application programming interface
endlegend
@enduml
```
````

For example, the [full reservation sequence](skills/locus-draw-puml/assets/types/sequence/plantuml.puml)
adds the inventory service and shows how it confirms a hold.

![A client reserves a seat through the API and inventory service](skills/locus-draw-puml/assets/types/sequence/plantuml.png)

Check the file locally with a PlantUML executable on `PATH`. Run these
commands from the checkout root in a shell with `mktemp`.

```sh
sample=$(mktemp -d)
cp skills/locus-draw-puml/assets/types/sequence/plantuml.puml "$sample/reservation.puml"
plantuml -charset UTF-8 -failfast2 -tpng "$sample/reservation.puml"
```

Inspect `reservation.png` in that directory and run the documentation
build. Hosts differ in their handling of fences, diagram wrappers and
standard includes. The [authoring guide](skills/locus-draw-puml/references/authoring.md)
covers those differences and the static image fallback.

## Give the skill to an agent

Use Node.js 22.12 or later. Run the command for each agent you use.

```sh
# Codex
npx @locus-forge/locus-draw-puml@0.3.0 codex
# Claude Code
npx @locus-forge/locus-draw-puml@0.3.0 claude
```

The installer copies the instructions, sources and previews into
`~/.agents/skills/locus-draw-puml` for Codex or
`~/.claude/skills/locus-draw-puml` for Claude Code. It stops if the target
already exists. To replace an older copy, move it outside the skills directory
first. Start a new session to use the skill.

The npm package also includes the single-file gallery at
`docs/catalog/index.html`. The optional scene converter is available
separately in the repository.

For a project-only installation from a checkout, copy the
[skill directory](skills/locus-draw-puml/) into the project.

```sh
# Run from this checkout. Set project to the root of the consuming project.
project='<project-root>'
mkdir -p "$project/.agents/skills"
target="$project/.agents/skills/locus-draw-puml"
if test -e "$target" || test -L "$target"; then
  echo "Existing skill preserved at $target"
else
  cp -R skills/locus-draw-puml "$target"
fi
```

Ask for PlantUML explicitly, for example “Add a PlantUML sequence showing
the reservation and its cancellation to the API guide.” Requests for a
UML diagram, C4 view or flowchart alone do not select this skill.

## When you need an editable scene

For Excalidraw, use the optional [transfer package](transfer/README.md).
It can also read the [earlier C4 extensions](docs/legacy/index.md).
Keep documents portable by starting with the native examples above.
The skill and gallery run independently of the transfer package.

## Verify a checkout

Use Node.js 22.12 or newer, Chrome or Chromium, PlantUML 1.2026.6 with
Java, and Graphviz including the `patchwork`, `neato` and `nop2` engines.
Run the full check on macOS or Linux from the repository root.

```sh
npm ci
npm --prefix transfer ci
npm run validate
```

The check verifies the self-contained site, renders full and short examples,
exercises the packaged scene converter and rebuilds the editable examples
in a temporary directory. For narrower checks see the
[gallery build](docs/catalog/README.md#maintain-the-gallery) and the
[scene build](examples/README.md#rebuild-the-scenes).

## Origin and license

The [C4 guide](skills/locus-draw-puml/references/architecture.md) credits Simon Brown,
links to the original CC BY 4.0 material and identifies the Locus adaptations.

The native examples, transfer code and compatibility references originated
in [Locus Draw](https://github.com/locus-forge/locus-draw/tree/ce678ceb80b7645517b883e0f48b0e13ffa52569).
They are maintained here under the [MIT license](LICENSE). PlantUML, Graphviz
and Excalidraw are separate projects with their own licenses.
