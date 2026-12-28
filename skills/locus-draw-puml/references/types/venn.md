# Venn diagram

[All examples](../index.md) · [Full source](../../assets/types/venn/plantuml.puml) · [Native PNG](../../assets/types/venn/plantuml.png)

## When to use it

Use the two circles for membership. Put each exclusive label outside the overlap and
the shared label inside it. Keep group names clear of the circles.

## Minimal source

```plantuml
@startdot
graph Access {
  graph [layout=neato, overlap=true]
  node [shape=circle, width=2.2, fixedsize=true, label=""]
  a [pos="-0.7,0!"]
  b [pos="0.7,0!"]
  node [shape=plaintext, width=0, fixedsize=false]
  left [label="Build", pos="-0.98,0!"]
  both [label="Deploy", pos="0,0!"]
  right [label="Undo", pos="0.98,0!"]
}
@enddot
```

## Limits

The example uses fixed positions and transparent fills. Area carries no quantitative
meaning. Reposition all labels when changing circle sizes.

## Related types

Use a [matrix](dp-security-matrix.md) to compare many sets against the same list of
items or [nested systems](nested.md) to show containment.

## Full example

![Venn diagram example](../../assets/types/venn/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/venn/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–4 | Opens a DOT graph. The `neato` layout keeps the chosen positions and permits overlap. The graph title sits above the sets. |
| 5–7 | Creates equal circles 2.4 inches wide. The center positions are 1.24 inches apart. The last two hex digits set the opacity of each fill. |
| 9–12 | Switches to plain text and places the set names above the circles. The exclamation mark pins each position. |
| 13–15 | Places Build inside Engineering, Deploy in the common lens and Rollback inside Operations. |
| 16–17 | Closes the graph and PlantUML block. |
