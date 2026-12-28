# Task tree

[All examples](../index.md) · [Full source](../../assets/types/task-tree/plantuml.puml) · [Native PNG](../../assets/types/task-tree/plantuml.png)

## When to use it

Use unadorned links for membership and a distinct arrow for a prerequisite that
crosses branches. Include a legend when both relationships appear.

## Minimal source

```plantuml
@startuml
rectangle "Release" as release
rectangle "Readiness" as readiness
rectangle "Rollout" as rollout
release -- readiness
release -- rollout
@enduml
```

## Limits

Sibling order alone creates no dependency. Hidden alignment links affect layout
only.

## Related types

Start with a [roadmap tree](roadmap-tree.md) for a two-sided mind map of tasks or
skills under one topic. Use a [linear process](linear-process.md) for execution
order. Use a [branching process](branching-process.md) if a result selects branches.
Sibling order in a tree carries no prerequisite by itself.

## Full example

![Task tree example](../../assets/types/task-tree/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/task-tree/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Opens the UML diagram and titles the scope under discussion. |
| 4–7 | Removes shadows and chooses a consistent font, size and edge color. |
| 8–9 | Sets sibling spacing via `nodesep` and separation between levels with `ranksep`. |
| 10–15 | Defines one rounded card style for the tree. |
| 17 | Declares Release and accentuates the root. |
| 18–19 | Declares Readiness and Rollout as the two middle-level cards with the same fill. |
| 20–23 | Declares Check migration, Review rollback, Publish bundle and Notify users as the leaves. |
| 25–26 | Connects Release to both branches with arrowless membership lines. |
| 27–28 | Makes migration and rollback review children of Readiness. |
| 29–30 | Makes publishing and notification children of Rollout. |
| 31–32 | Orders siblings within each branch with invisible links. These are layout hints. |
| 33 | Requires Review rollback to finish before Publish bundle in the other branch. |
| 35–38 | Places a legend below the tree and explains each visible line style. |
| 39 | Closes the diagram. |
