# Wardley map

[All examples](../index.md) · [Full source](../../assets/types/wardley/plantuml.puml) · [Native PNG](../../assets/types/wardley/plantuml.png)

## When to use it

Place the visible user need above its dependencies. Assign coordinates within the
four evolution stages. Use a separate dashed arrow for the expected move.

## Minimal source

```plantuml
@startdot
digraph Search {
  graph [layout=nop2, splines=line]
  node [shape=plaintext]
  genesis [label="Genesis", pos="35,10!"]
  product [label="Product", pos="180,10!"]
  need [label="Find products", pos="55,140!"]
  index [label="Search index", pos="170,80!"]
  need -> index [dir=none]
}
@enddot
```

## Limits

Graphviz nop2 preserves the stated positions. The vertical axis is ordinal. Recheck
label spacing and stage boundaries when a component moves.

## Related types

Use a [dependency graph](dependency.md) when position carries no strategic meaning
or a [quadrant chart](quadrant.md) for two independent scores.

## Full example

![Wardley map example](../../assets/types/wardley/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/wardley/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–5 | Opens a fixed-position DOT graph. The background draws the visibility axis, the evolution axis and three stage separators. |
| 6–14 | Places the title, the two visibility labels, the four band names and the movement key. |
| 16–17 | Sets the size and appearance of the component dots. |
| 18–24 | Defines a helper that takes a component position in points and places its label 23 points above the dot. |
| 25–28 | Places the four components in the chosen bands and in decreasing order of visibility. Ranking uses an accent. |
| 29–32 | Adds the movement target and the three plain dependency lines. The dashed arrow marks the plan to move Ranking into Product. |
| 33–34 | Closes the graph and PlantUML block. |
