# Service blueprint

[All examples](../index.md) · [Full source](../../assets/types/service-blueprint/plantuml.puml) · [Native PNG](../../assets/types/service-blueprint/plantuml.png)

## When to use it

Align customer actions, visible service steps, backstage work and support by stage.
Mark the line of visibility and use named DOT ports to link the cells exchanging a
reference.

## Minimal source

```plantuml
@startdot
digraph booking {
  node [shape=box];
  subgraph cluster_visible {label="Visible"; confirm;}
  subgraph cluster_hidden {label="Backstage"; reserve;}
  reserve -> confirm [label="reference"];
}
@enddot
```

## Limits

The cross-boundary arrow follows a specific artifact. Columns indicate stage order,
with no time scale.

## Related types

A swimlane assigns actions to owners. A blueprint adds the boundary of customer
visibility. [Read the related syntax](swimlane.md).

## Full example

![Service blueprint example](../../assets/types/service-blueprint/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/service-blueprint/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Graphviz DOT source. |
| 2–5 | Build one stage grid and leave room outside it for a handoff. |
| 6 | Define the shared request and confirmation stages. |
| 7–8 | Align the customer and visible service actions. Name the last frontstage cell as a port. |
| 9 | The full-width band marks the boundary between visible and hidden service actions. |
| 10–12 | Keep backstage and support actions aligned. Name the created reference as a second port. |
| 13–14 | Route the confirmation reference around the outer edge from the hidden service to its visible consumer. |
| 15 | Close the source. |
