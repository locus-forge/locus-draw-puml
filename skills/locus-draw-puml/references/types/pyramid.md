# Ranked pyramid

[All examples](../index.md) · [Full source](../../assets/types/pyramid/plantuml.puml) · [Native PNG](../../assets/types/pyramid/plantuml.png)

## When to use it

Use equal-height trapezoids ordered from the broad base to the narrow top. Keep a
small gap between tiers and adjust labels to fit the narrowest one.

## Minimal source

```plantuml
@startdot
digraph Priorities {
  node [shape=trapezium, height=0.6, fixedsize=true]
  Recovery [width=1.6]
  Detection [width=2.8]
  Prevention [width=4]
  Recovery -> Detection -> Prevention [style=invis]
}
@enddot
```

## Limits

Tier width expresses rank. Use measured values on a common scale when the reader
needs to compare counts.

## Related types

Use a [bar chart](bar.md) for numeric comparisons or a [layer stack](layers.md) to
show architectural responsibilities.

## Full example

![Ranked pyramid example](../../assets/types/pyramid/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/pyramid/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–4 | Opens a top-to-bottom DOT graph, places the title and controls the gap between tiers. |
| 5–6 | Sets a common 0.625-inch height and trapezium shape for all tiers. |
| 7–10 | Names the four tiers and increases their widths toward the base. The first tier uses a distinct fill. |
| 11 | Orders the ranks with invisible edges. |
| 12–13 | Closes the graph and PlantUML block. |
