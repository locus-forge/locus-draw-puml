# SBGN process fragment

[All examples](../index.md) · [Full source](../../assets/types/sbgn/plantuml.puml) · [Native PNG](../../assets/types/sbgn/plantuml.png)

## When to use it

Use the small DOT example as a notation key. Distinguish the process square from the
labeled pools and mark the role of each connecting arc.

## Minimal source

```plantuml
@startdot
digraph model {
  rankdir=LR;
  step [label="", shape=square, width=0.25];
  A -> step [arrowhead=none]; step -> B;
  M -> step [arrowhead=odiamond];
}
@enddot
```

## Limits

The example illustrates a small set of graphical conventions. It provides no
complete model or notation validator.

## Related types

A data flow follows records, transformations and storage. [Read the related
syntax](data-flow.md).

## Full example

![SBGN process fragment example](../../assets/types/sbgn/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/sbgn/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Graphviz DOT source. |
| 2–5 | Use a left-to-right process-description fragment inside one compartment. |
| 6–8 | Give abstract species rounded glyphs and the process a small square. |
| 9–11 | The process consumes A and produces B. The open diamond marks modulation. |
| 12–13 | Close the compartment and graph. |
| 14 | Close the source. |
