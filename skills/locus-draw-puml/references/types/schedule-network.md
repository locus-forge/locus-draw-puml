# Schedule network

[All examples](../index.md) · [Full source](../../assets/types/schedule-network/plantuml.puml) · [Native PNG](../../assets/types/schedule-network/plantuml.png)

## When to use it

State each duration in the same unit. Trace all paths to the finish and mark the
longest one with text as well as color. State the slack on the shorter branch.

## Minimal source

```plantuml
@startuml
rectangle "Build: 4 days" as A
rectangle "Copy: 2 days" as B
rectangle "Verify: 1 day" as V
A --> V
B --> V
@enduml
```

## Limits

This example assumes a common start and unlimited resources. Recalculate durations
and slack whenever dependencies change.

## Related types

Use Gantt when calendar dates and time-scaled bars matter. [Read the related
syntax](gantt.md).

## Full example

![Schedule network example](../../assets/types/schedule-network/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/schedule-network/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Read the network from the start milestone to completion. |
| 3–7 | Declare durations for both parallel paths and the shared final activity. |
| 8–10 | Highlight the five-day critical path through Build and Verify. |
| 11–16 | Copy can finish two days later without delaying verification. |
| 17 | Close the source. |
