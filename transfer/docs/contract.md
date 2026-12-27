# Transfer and legacy source contracts

For a runnable example, see [Build a scene](../README.md#build-a-scene). The CLI prints a JSON result on success. Failure exits with code 1 and writes JSON to stderr. Inspect `error` and `diagnostics`. Each diagnostic includes the source path, line and column when available.

## Select a command

| Input and purpose | Command | Result |
| --- | --- | --- |
| Native PlantUML with optional comment records | `locus-draw-puml build --source diagram.puml --out-dir out/diagram --svg` | One editable scene, PNG, optional SVG and grid report per page. A page with details also gets a details report. |
| Legacy C4 and `LM_*` declarations | `locus-draw-puml build --source legacy.puml --mode legacy --out-dir out/legacy` | Source JSON, editable scene and PNG using the legacy card layout. |
| Validate legacy data | `locus-draw-puml compile --source legacy.puml --out source.map.json` | Schema-v1 JSON in a new file. |
| Render legacy data in native PlantUML | `locus-draw-puml preview --source legacy.puml --out-dir out/preview` | PlantUML source without details and a local include. Run PlantUML separately to draw it. |

Every command accepts a regular file of at most 4 MiB. A schema-v1 `.json` input selects the legacy path. The legacy text parser also has a 2,000,000-character limit. Choose a fresh destination. For `compile`, the parent directory must already exist.

The `build` command launches a local Chromium instance and closes it after export. Pass `--chromium` or set `CHROMIUM_PATH` to select an executable. The `--timeout` value is a positive integer in milliseconds. It defaults to 60000 and has a maximum of 300000. Each render step and browser attempt has its own budget.

## Transfer ordinary PlantUML

PlantUML draws native SVG pages. The converter creates editable shapes, text, groups and links. The browser runs Excalidraw conversion and restore checks before exporting files. Inspect `diagnostics.json` for simplifications such as rounded corners, lost bold or italic formatting, gradients and links without bindings.

The first page uses the input stem. Later pages append `_001`, `_002` and so on. The CLI checks that the files match PlantUML's reported page count, names and sizes. It rejects raster output, missing pages, error images and unsupported SVG elements. The PNG and optional `--svg` image both come from the restored scene.

The CLI stages all output together. It refuses an existing destination, including a directory created by another process before publication. Keep the inputs and their parent directories stable during the build. Concurrent replacement of a directory in the input tree or of the output directory itself falls outside this guarantee.

### Input files and tools

Select PlantUML with `--plantuml`, `LOCUS_DRAW_PLANTUML`, a `plantuml` launcher on `PATH`, or the managed JAR, in that order. For diagrams that require Graphviz, set `GRAPHVIZ_DOT` or place `dot` on `PATH`. Sequence diagrams can run without Graphviz.

The transfer expands literal `!include`, `!include_many`, `!include_once` and `!includesub` directives. It accepts files under the source directory and the packaged [resources](../assets/). It matches each open file with its resolved path before reading it. Use up to 200 files, 32 levels of includes and 4 MiB of included content. Each directive inlines the selected content, matching the behavior tested with PlantUML 1.2026.6. Other versions warn with `TRANSFER_INCLUDE_REPEATED` on repeated includes. Missing files stay in the input so PlantUML can skip inactive branches or diagnose an active include at its original line.

The runner uses the PlantUML `SANDBOX` profile. Standard-library includes such as `<C4/C4_Context>` remain available. The transfer refuses network URLs, paths outside allowed roots, computed paths, dynamic file reads, external themes and embedded file references. A guard checks the DOT sent to Graphviz after preprocessing. It refuses `image`, `shapefile`, `imagepath` and `fontpath` attributes. Use literal local sources in a trusted directory tree.

### Grid placement

Add these PlantUML comments inside a diagram to move one element in the editable result. Native PlantUML ignores the comments.

```plantuml
'draw: grid step (140, 95)
'draw: place publish at (1.5, 3)
```

- Read `<stem>.grid.json` for the origin, step and names. Match `customData.plantuml.name`, using the full name or an unambiguous last dotted segment. Quote names with spaces.
- The origin is the center of the top-left element. Coordinates increase right and down in half-cell increments. Without a declared step, each axis uses the median gap between adjacent groups of centers. A single row or column can borrow the other axis's step.
- The placed element moves with its group. The transfer reroutes its bound links and adjusts labels. Other elements retain their positions. The canvas grows as needed.
- The grid file records each element's center, cell, nearest valid cell and any move in `placed.from` and `placed.to`. Check `notOnGrid` for elements such as sequence participants. Inspect `DRAW_PLACE_OVERLAP` and `DRAW_LINK_CROSSING` warnings visually.

A multi-page source must have an unambiguous page for each record. The transfer counts diagram starts and `newpage` lines outside text blocks. A conditional, procedure or macro can change this count, including the C4 conditionals in `draw-style.iuml`. If a record triggers `DRAW_RECORD_PAGE`, move the affected page into its own source.

### Details and sources

Attach details to a named object using a block comment. Use a line comment for source citations. The records leave the image unchanged.

```plantuml
/' LM_Details(loan_api)
Handles **loan** requests.
'/
' LM_Sources(loan_api, docs/adr/0007-loans.md, src/loans/api.ts:12-80)
```

Open and close a block on separate lines in one file. Keep it within one diagram and one included section. CommonMark indentation, blank lines and trailing spaces are preserved. Repeated blocks join with two newlines in source order. A single element can have up to 16,384 characters of details and 16 citations.

Use project-relative paths, optionally followed by `:line` or `:start-end`. Double-quote a path containing commas. Addresses use the same names as grid placement. Links without unique names cannot carry details.

Only pages with records get a `<stem>.details.json` file. Before writing it, the CLI confirms that each `sceneId` identifies a live element with the same name in the saved scene.

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | number | Format version 1 |
| `page` | number | Page number starting at 1 |
| `scene` | string | Scene filename |
| `elements` | array | One entry per object in order of first mention |
| `elements[].name` | string | Full name from `customData.plantuml.name` |
| `elements[].kind` | string | Object kind from `customData.plantuml.kind` |
| `elements[].sceneId` | string | Binding frame or main shape ID, falling back to the object's first scene element |
| `elements[].details` | string | Optional joined CommonMark text |
| `elements[].detailsFormat` | string | `commonmark-v1` whenever details are present |
| `elements[].sources` | array of strings | Optional citations in source order |

### Styles

`--style default` preserves the source appearance. `--style handwritten` uses Excalifont while retaining fills. Explicit flags override the selected profile. The profile accepts one optional key, `style`, with the value `plantuml`, `draw`, `handwritten` or a relative `.iuml` path.

The project profile in `.locus/locus.draw-puml.json` takes precedence over `~/.locus-draw-puml/settings.json`. When migrating, copy the style preference to the new file. Each tool has its own settings and cache. Relative paths start at the directory containing the profile.

```sh
# From a consumer with the package installed and an existing docs directory
npx --no-install locus-draw-puml settings
npx --no-install locus-draw-puml style add --dir docs
```

`settings` prints the effective value and origin. `style add` copies the chosen file or the bundled [Draw style](../assets/draw-style.iuml) into the target directory. It prints the include line to put after any standard library include. A handwritten style needs no include. Both commands accept `--project` to override Git root detection. Detection starts at the working directory for `settings` and at `--dir` for `style add`.

Keep an existing identical copy or choose a different location for a changed file. The command refuses to overwrite it. The destination directory itself must be a real directory. The style file contains PlantUML syntax and cannot be used inside a DOT graph.

## Maintain legacy sources

The legacy reader accepts a restricted set of C4 and `LM_*` declarations. It treats macros and includes as data. Calls to `LM_Details` and `LM_Sources` belong to this language. A normal transfer reads only comment records and warns with `TRANSFER_LEGACY_DIALECT` when it detects the old declarations.

A legacy build writes `source.map.json`, `<id>.excalidraw`, `<id>.png` and `diagnostics.json`. The image uses 24 units of padding. Details stay in the source JSON. The legacy router can retry a default layout with its own time budget.

The `preview` command writes `<id>.preview.puml` and `artifacts/locus-map.puml`. The [compatibility include](../assets/locus-map.puml) supplies the required declarations to native PlantUML. Keep its basename and relative path. Both `preview` and `compile` run without PlantUML or Chromium.

## Resolve failures

| Diagnostic | What to check |
| --- | --- |
| `CLI_ARGUMENT` | See the selected command's `--help`. |
| `SOURCE_SIZE`, `SOURCE_FORMAT` | Check the extension and input size. |
| `OUTPUT_EXISTS`, `EEXIST` | Select a new output path. |
| `PLANTUML_REQUIRED`, `JAVA_REQUIRED`, `GRAPHVIZ_REQUIRED` | Check local tools with `doctor`. |
| `PLANTUML_INCLUDE_REFUSED` | Check the reported include, file access or DOT attribute. |
| `PLANTUML_FAILED`, `PLANTUML_RASTER` | Inspect the native render. A raster-only page needs native image output. |
| `BROWSER_REQUIRED`, `BROWSER_TIMEOUT` | Verify the Chromium path and timeout. |
| `RENDERER_VERSION`, `CLIENT_MISSING` | Rebuild the package from the lockfile. |
| `TRANSFER_RESTORE_CHANGED` | Inspect the reported geometry or binding change. |
| `DRAW_COMMAND_UNKNOWN`, `DRAW_COMMAND_INVALID` | Check comment syntax and duplicate placement or step values. |
| `DRAW_CELL_INVALID`, `DRAW_GRID_UNDEFINED` | Use half steps and specify a positive grid step when too few elements exist to measure one. |
| `DRAW_NAME_UNKNOWN`, `DRAW_NAME_AMBIGUOUS`, `DRAW_PLACE_UNSUPPORTED` | Read the grid report from an initial build without placement records. Use full names and individually movable objects. |
| `DRAW_RECORD_PAGE` | Isolate the page containing records. |
| `DRAW_DETAILS_FORM`, `DRAW_DETAILS_INVALID` | Check block boundaries, selected sections, size and citation limits. |
| `DRAW_DETAILS_UNSUPPORTED`, `DRAW_DETAILS_UNBOUND` | Check that the name identifies one live scene object. |
| `SETTINGS_INVALID`, `SETTINGS_JSON`, `SETTINGS_UNREADABLE` | Inspect the named profile and JSON pointer. |
| `STYLE_LINK`, `STYLE_EXISTS`, `STYLE_MISSING` | Check the real target directory, existing file and selected source style. |
