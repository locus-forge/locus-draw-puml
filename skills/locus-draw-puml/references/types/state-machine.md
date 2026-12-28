# State machine

[All examples](../index.md) · [Full source](../../assets/types/state-machine/plantuml.puml) · [Native PNG](../../assets/types/state-machine/plantuml.png)

## When to use it

Follow one subject through its lifecycle. Name each state as a condition and each
transition with an event. Put a guard in brackets when the event alone is
insufficient.

## Minimal source

```plantuml
@startuml
state Draft
state Published
[*] --> Draft
Draft --> Published : Approve [checks passed]
Published --> [*]
@enduml
```

## Limits

Show completion only when the subject has a real terminal state. A continuously
running machine may return to an earlier state.

## Related types

Use a [branching process](branching-process.md) for the order of work across
activities. Use [sequence](sequence.md) for messages exchanged by several
participants.

## Full example

![State machine example](../../assets/types/state-machine/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/state-machine/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–3 | Opens and titles the diagram and hides empty state descriptions. |
| 4–6 | Declares Draft, In review and Published. The alias Review is used in transitions. |
| 8 | Enters Draft from the initial marker. |
| 9 | Submit moves Draft to In review. |
| 10 | Request changes returns In review to Draft. |
| 11 | Approve reaches Published when checks have passed. |
| 12–13 | Links Published to the final marker and closes the diagram. |
