# Interactive HTML and companion notes

Export a clean native `.puml` diagram directly to a self-contained interactive HTML page without Chromium. Keep the `.puml` file 100% pure PlantUML with zero `LM_Details` or `LM_Sources` tags, and place all clickable notes, citations, and Markdown attachments in a sidecar `.notes.mjs` (or `.notes.json`) file.

## Clean source plus companion notes

Keep the diagram itself untouched so it renders identically in GitHub, IDEs, and PlantUML CLI:

```plantuml
@startuml
autonumber
participant "Web App" as web
participant "Orders API" as api
participant "Payment Service" as pay

web -> api : Create order
api -> pay : Charge card
alt accepted
  pay --> api : Payment ok
else declined
  pay --> api : Payment failed
end
api -> pay : Charge card
@enduml
```

Pair it with `orders.notes.mjs` in the same folder:

```js
export default {
  id: "orders-checkout",
  title: "Orders Checkout",
  plantuml: "./orders.puml",
  objects: {
    web: {
      summary: "Customer checkout SPA",
      details: "Validates the cart before calling **Orders API**.",
      materials: ["./notes/checkout-runbook.md"],
      sources: ["src/web/checkout.tsx:14-60"],
    },
    api: { summary: "Orders orchestration service" },
    pay: { summary: "External card processor" },
  },
  messages: [
    {
      id: "charge-first",
      from: "api",
      to: "pay",
      label: "Charge card",
      occurrence: 1,
      summary: "Initial authorization attempt",
    },
    {
      id: "payment-declined",
      from: "pay",
      to: "api",
      label: "Payment failed",
      within: ["alt accepted", "else declined"],
      summary: "Processor rejected the card",
    },
  ],
};
```

- `objects` keys match an element's full qualified name (such as `library_loans.loan_api`) or a unique dotted suffix (`loan_api`).
- `messages` and `relations` match edges by `(from, to)`, optional `label` (matching either the first line or full multiline `"Label\n[Tech]"` for C4), optional `within` block header or path (`"alt accepted"`, `"else declined"`, `["alt accepted", "else declined"]`), and optional 1-based `occurrence`.
- `materials` lists relative `.md` files inside the companion directory. In standalone HTML they are appended as `### <filename>` sections after `details`; paths escaping the companion directory are refused.
- `[[https://...]]` or C4 `$link="https://..."` links on a bound element are automatically collected into its drawer `sources`.
- Use `.notes.json` when JavaScript modules are disabled with `--no-js-notes`.

## Export interactive HTML

Run the browserless `html` command (requires PlantUML, does not require Chromium):

```sh
locus-draw-puml html \
  --source orders.notes.mjs \
  --out orders.html
```

Or pass a clean `.puml` directly with optional `--notes` (a bare `.puml` without `--notes` exports a zoomable SVG document):

```sh
locus-draw-puml html \
  --source orders.puml \
  --notes orders.notes.json \
  --out orders.html \
  --theme editorial \
  --layout split-right \
  --locale en \
  --no-js-notes
```

### Theme choices

- `--theme editorial` (default) keeps PlantUML's crisp paper canvas and native palette intact while the header and `split-right` note drawer adapt to light and dark mode.
- `--theme t3-adaptive` strips the white page background and remaps neutral light fills and dark strokes/text to adaptive CSS variables, while freezing dark saturated C4 entity fills (such as `#438DD5` and `#08427B`) so white text and icons stay legible.

## Supported diagram types and limits

- **Supported for clickable notes (`objects`, `messages`, `relations`):** Sequence, C4 (Context, Container, Component, Dynamic), Component/Deployment, UML Class, State, and Graphviz `@startdot`.
- **Activity diagrams (`ACTIVITY`):** PlantUML does not emit stable semantic element IDs for activity steps or branches. Passing non-empty `objects`, `messages`, or `relations` for an `ACTIVITY` diagram fails with `PUML_ACTIVITY_TARGETS_UNSUPPORTED`. A bare activity `.puml` with no companion targets still exports as zoomable HTML.
- **No `LM_*` comments:** Combining `LM_Details` or `LM_Sources` comments inside `.puml` with `html` or `build --notes` fails with `TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES`.
