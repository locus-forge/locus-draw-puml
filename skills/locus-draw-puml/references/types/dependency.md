# Dependency graph

[All examples](../index.md) · [Full source](../../assets/types/dependency/plantuml.puml) · [Native PNG](../../assets/types/dependency/plantuml.png)

## When to use it

Declare each module once, point from consumer to dependency and label the reason for
the link. Make the back edge of a cycle easy to identify.

## Minimal source

```plantuml
@startuml
component App
component Tests
component Parser
component Schema
App --> Parser
Tests --> Parser
Parser --> Schema
Schema ..> Parser
@enduml
```

## Limits

Check the direction against actual imports or runtime calls. A shared dependency
alone cannot establish a cycle.

## Related types

Use a task tree for a hierarchy of ownership or decomposition. [Read the related
syntax](task-tree.md).

## Full example

![Dependency graph example](../../assets/types/dependency/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/dependency/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Order the build graph left to right. |
| 3–6 | Declare each module once. |
| 7–8 | Point from dependent to dependency. Both clients use Parser. |
| 9–10 | These opposing dependencies form a real cycle. |
| 11 | Close the source. |
