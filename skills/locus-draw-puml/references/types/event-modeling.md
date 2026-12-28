# Event modeling

[All examples](../index.md) · [Full source](../../assets/types/event-modeling/plantuml.puml) · [Native PNG](../../assets/types/event-modeling/plantuml.png)

## When to use it

Name the command as an action and the resulting event in the past tense. Keep the
command handler, event journal and projection separate so the reader can follow the
change.

## Minimal source

```plantuml
@startuml
actor Editor
Editor -> Handler : Rename
Handler -> Journal : Renamed
Journal -> View : project event
@enduml
```

## Limits

This slice follows one command through one event. Vertical order conveys causality,
with no latency scale.

## Related types

Use sequence for calls and replies without the command, event and read-model roles.
[Read the related syntax](sequence.md).

## Full example

![Event modeling example](../../assets/types/event-modeling/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/event-modeling/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2–5 | Use one lane per role in an interaction. |
| 6–9 | Follow a rename command to its persisted fact and projection. |
| 10 | Close the source. |
