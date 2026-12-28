# Fishbone

[All examples](../index.md) · [Full source](../../assets/types/fishbone/plantuml.puml) · [Native PNG](../../assets/types/fishbone/plantuml.png)

## When to use it

Start with one observed effect. Group candidate causes on the ribs of a DOT graph
and align the joints along a single spine.

## Minimal source

```plantuml
@startdot
digraph causes {
  rankdir=LR;
  joint [shape=point];
  Staffing -> joint [arrowhead=none];
  Systems -> joint [arrowhead=none];
  joint -> Delay;
}
@enddot
```

## Limits

Each rib describes a hypothesis. Its size or angle carries no causal weight.

## Related types

A task tree breaks down work. A fishbone organizes possible contributors to an
effect. [Read the related syntax](task-tree.md).

## Full example

![Fishbone example](../../assets/types/fishbone/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/fishbone/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Graphviz DOT source. |
| 2–4 | Keep a horizontal spine, straight branches and simple text nodes. |
| 5–8 | The spine begins at a small point and ends at the boxed observed effect. |
| 9–11 | Place one labeled cause group above the spine and a second below it. |
| 12–13 | Both ribs meet the spine before the effect. |
| 14 | Close the source. |
