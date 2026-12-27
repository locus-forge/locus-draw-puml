# Feedback loop

[All examples](../index.md) · [Full source](../../assets/types/loop/plantuml.puml) · [Native PNG](../../assets/types/loop/plantuml.png)

## When to use it

Connect the repeatable steps in one cycle. Name the feedback on the return arrow.
Put the accumulating evidence store outside the cycle and use a distinct link style
for reads and writes.

## Minimal source

```plantuml
@startuml
rectangle Propose
rectangle Release
rectangle Observe
Propose --> Release
Release --> Observe
Observe --> Propose : refine
@enduml
```

## Limits

The dashed links describe state shared between iterations. They add no new phase to
the loop.

## Related types

Use a state machine for the events that change one subject’s state. [Read the
related syntax](state-machine.md).

## Full example

![Feedback loop example](../../assets/types/loop/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/loop/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2–5 | Name three stages and the store that accumulates observations. |
| 6–8 | Close the cycle by routing observations back to the next proposal. |
| 9–10 | Separate evidence accumulation from the sequence with a dashed arrow. |
| 11 | Close the source. |
