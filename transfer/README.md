# Editable scenes from PlantUML

Use this optional package when someone needs to edit the shapes and connectors in Excalidraw. For a diagram embedded in documentation, the native PlantUML source works on its own.

## Build a scene

Run the commands from this directory. Use Node.js 20.19 or later in the 20.x series, or 22.12 or newer. A transfer needs PlantUML, Java and a local Chrome or Chromium. Install Graphviz for diagrams that use `dot`, including the example below.

```sh
npm ci
npm run build
node dist/bin/locus-draw-puml.js doctor
```

Save this example as `request.puml`. PlantUML draws two connected rectangles. The transfer also attaches a Markdown explanation to the API.

```plantuml
@startuml
rectangle "Portal" as portal
rectangle "API" as api
portal --> api : submit
/' LM_Details(api)
Accepts **requests** from the portal.
'/
' LM_Sources(api, src/service.ts:4)
@enduml
```

```sh
# Choose a new output directory for each run.
node dist/bin/locus-draw-puml.js build --source request.puml --out-dir out/request --svg
```

Open `out/request/request.excalidraw` to edit the result. The PNG and optional SVG show the saved scene. The grid report lists element names and coordinates. In `request.details.json`, each `sceneId` identifies the element that carries the explanation. Check `diagnostics.json` for routing warnings and visual differences.

See the [transfer contract](docs/contract.md) for placement, multi-page output, styles and failure codes.

## Use the CLI from another project

Pack the local build and install the resulting archive in the consuming project. This package is private. The archive includes the browser renderer and the two PlantUML includes. It needs no sibling checkout or global skill installation.

```sh
# From this directory, after npm ci
archive="$PWD/$(npm pack --silent)"
cd '<consumer-project>'  # path to the project that owns request.puml
npm install "$archive"
npx --no-install locus-draw-puml build --source request.puml --out-dir out/scene
```

To select installed tools, use `--chromium` or `CHROMIUM_PATH`, `--plantuml` or `LOCUS_DRAW_PLANTUML` for the launcher or JAR, and `GRAPHVIZ_DOT` for Graphviz. The CLI searches for locally available tools when these are unset.

`doctor` checks tools without installing them. Run `setup --help` for optional installers. `setup java` and `setup graphviz` use the system package manager. `setup chromium` and `setup plantuml` reuse existing tools or download them into this package's cache.

## Keep legacy sources editable

For C4 sources with `LM_*` declarations, `compile` writes schema-v1 JSON. `preview` produces a PlantUML rendering source without details, plus its compatibility include. To keep the complete data and the old card layout, use `build --mode legacy`. A JSON input always selects the legacy builder.

```sh
# In a consumer with a legacy source and the local package installed
npx --no-install locus-draw-puml compile --source legacy.puml --out source.map.json
npx --no-install locus-draw-puml preview --source source.map.json --out-dir out/preview
npx --no-install locus-draw-puml build --source legacy.puml --mode legacy --out-dir out/legacy
```

## Use the Node.js API

The main export renders native SVG pages and converts them into element data. Use the CLI for the final Excalidraw conversion, restore checks and file output.

```js
import { convertPlantumlSvg, renderPlantumlPages } from "@locus-forge/locus-draw-puml-transfer";

const { pages } = await renderPlantumlPages("request.puml");
for (const { page, svg } of pages) {
  const drawing = convertPlantumlSvg(svg, { page });
  console.log(page, drawing.stats);
}
```

The `/source` export owns the legacy parser, canonical printer and source positions. A failed parse raises `DrawSourceError` with a `diagnostics` array. Use `locatePlantumlDiagnostics` to map later validation messages to the original text.

```js
import { readFile } from "node:fs/promises";
import {
  parsePlantumlSource, printPlantumlSource, printPlantumlPreview,
} from "@locus-forge/locus-draw-puml-transfer/source";

const sourcePath = "legacy.puml";
const { source } = parsePlantumlSource(await readFile(sourcePath, "utf8"), { sourcePath });
const canonical = printPlantumlSource(source);
const preview = printPlantumlPreview(source);
```

The shared schema, layout and scene APIs come from `@locus-forge/locus-draw`. The transfer package owns the PlantUML runner, SVG conversion, grid and details records, legacy language and CLI.

## Verify a checkout

```sh
# In transfer/ with the tools listed above
npm ci
npm run validate
```

The full check builds the package, runs the test suite, installs the tarball in a temporary project and exercises the CLI and both public imports. The live reference tests use PlantUML 1.2026.6 and Graphviz. The editor tests move, resize, save and reopen transferred objects in Excalidraw 0.18.1. On Windows, run `npm run build` followed by `npm run test:installed` for the installed checks. Some checkout tests use POSIX shell fixtures.
