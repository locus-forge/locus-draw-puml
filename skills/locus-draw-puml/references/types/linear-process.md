# Linear process

[All examples](../index.md) · [Full source](../../assets/types/linear-process/plantuml.puml) · [Native PNG](../../assets/types/linear-process/plantuml.png)

## When to use it

Keep the entry event, actions and result on one reading axis. Begin each action with
a verb and make the final handoff explicit.

## Minimal source

```plantuml
@startuml
left to right direction
rectangle "Record visitor name" as record_name
rectangle "Allocate a badge" as allocate
record_name --> allocate
@enduml
```

## Limits

This path assumes every step succeeds. Add a decision or retry only when the source
material describes one.

## Related types

Use a [flowchart](branching-process.md) for choices and retries. Use a [data
flow](data-flow.md) when each arrow should name a payload.

## Full example

![Linear process example](../../assets/types/linear-process/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/linear-process/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–3 | Opens the diagram, gives the badge-registration path a title, and makes the reading axis left to right. |
| 5–8 | Removes shadows and sets the common font, size, and arrow color. |
| 9–14 | Sets default card fill, border, text and rounded corners. |
| 16 | Declares the arrival event. A literal `\n` wraps the caption while `arrival` stays the alias. |
| 17 | Records the visitor name. |
| 18 | Allocates the badge as a distinct action. |
| 19 | Registers the allocated badge number. |
| 20 | Gives the handover result a different fill while preserving its shape. |
| 22 | Connects arrival to the first action. |
| 23 | Continues from recording to allocation. |
| 24 | Continues from allocation to number registration. |
| 25 | Ends at handover after registration. |
| 26 | Closes the diagram. |
