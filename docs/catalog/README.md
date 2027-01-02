---
title: "PlantUML examples for documentation"
type: guide
status: active
updated: "2026-12-30T21:22:04Z"
source_commit: "f54e8d4d4e93"
update_event: "user_request"
context: "changes=XL files=49"
description: "Search, copy and regenerate the offline documentation examples."
---

# PlantUML examples for documentation

Open [the gallery](index.html) in a browser or [choose a diagram by question](../../skills/locus-draw-puml/references/index.md) in Markdown.
The gallery works as a single offline file. Its 51 examples include the
native PNG, complete source, a shorter starter and a guide to each line.

## Use an example

1. Search by topic, syntax or label. Press `/` to focus the search field.
   Filter by family or by an opening directive such as `@startgantt`.
2. Use **Copy prompt** for an editable agent prompt (check
   **Include catalog example as reference** to append the full `plantuml`
   block). For manual use, expand **Source, CLI & technical reference**:
   - **Copy Markdown** wraps the complete diagram in a `plantuml` fence for
     Markdown hosts.
   - **Copy source** copies the raw PlantUML file.
   - **Minimal starter** → **Copy starter** copies a shorter starting point.

   If clipboard access is blocked, copy the selected text in the dialog.
3. Edit the sample names and relationships. Verify the result in the target
   documentation build. See [Authoring for documentation](../../skills/locus-draw-puml/references/authoring.md)
   for renderer requirements and a static image fallback.

To share a view, append the example slug to the URL, as in
`index.html#c4-container` or `index.html#sequence`. Follow **Related examples** from C4 context to
[C4 Dynamic](../../skills/locus-draw-puml/references/types/c4-dynamic.md) for the permit
scenario, or from C4 components to [C4 Code](../../skills/locus-draw-puml/references/types/c4-code.md)
for the formatter design. The [JSON index](catalog.json)
lists the slugs, category keys and paths relative to the repository root.

The [additional examples](../../examples/README.md) cover scene transfer and
source extensions separately.

## Maintain the gallery

The [skill index](../../skills/locus-draw-puml/references/index.md) owns the
family, display name, order and reader question. Each row points to a guide
in `references/types/` inside the skill. Keep its starter, limits, related
links and line numbers in sync with `assets/types/<slug>/plantuml.puml`.

Run from the repository root with Node.js 22.12 or later, PlantUML 1.2026.6,
Graphviz and a local Chrome or Chromium. Set `LOCUS_DRAW_PLANTUML` or
`CHROMIUM_PATH` to the executable when it is outside the usual search paths.

```sh
npm ci
npm run catalog:generate
npm run catalog:check
npm run test:catalog
```

Generation renders every full example and starter before writing the PNGs,
`index.html` and `catalog.json`. The freshness check compares the generated pages
against the checked-in guides, sources and previews without starting PlantUML.
Use the following command to exercise the native renderer in an empty temporary
directory without updating the tracked gallery.

```sh
npm run catalog:render
```
