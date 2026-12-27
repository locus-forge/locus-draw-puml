# Treemap

[All examples](../index.md) · [Full source](../../assets/types/treemap/plantuml.puml) · [Native PNG](../../assets/types/treemap/plantuml.png)

## When to use it

Give each tile a positive area weight and a short label with the same value and
unit. Use the Graphviz patchwork layout for proportional areas.

## Minimal source

```plantuml
@startdot
graph Bundle {
  layout=patchwork
  runtime [label="Runtime 60 MB", area=60]
  ui [label="UI 40 MB", area=40]
}
@enddot
```

## Limits

The example uses a flat partition. Check small tiles for clipped labels. A nested
group can lose its caption when space is tight.

## Related types

Use a [bar chart](bar.md) for precise comparisons or [nested systems](nested.md) to
show scope without a quantity.

## Full example

![Treemap example](../../assets/types/treemap/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/treemap/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–4 | Opens a DOT graph and selects the Graphviz `patchwork` layout. The title names the quantity and unit. |
| 5–6 | Sets a common outline and label style for the tiles. |
| 7–10 | Gives each tile a name, a printed quantity and an `area` weight. Graphviz partitions the available square in proportion to those weights. |
| 11–12 | Closes the graph and PlantUML block. |
