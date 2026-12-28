# Flowchart

[All examples](../index.md) · [Full source](../../assets/types/branching-process/plantuml.puml) · [Native PNG](../../assets/types/branching-process/plantuml.png)

## When to use it

Show the action that produces the decision input before asking the question. Label
both outcomes and use a backward action for the correction that happens on the
return path.

## Minimal source

```plantuml
@startuml
start
repeat
  :Check address;
backward :Request correction;
repeat while (Address valid?) is (Invalid) not (Valid)
:Dispatch parcel;
stop
@enduml
```

## Limits

Check both paths through the repeat block. The loop executes its body at least once
and repeats when the first labeled outcome applies.

## Related types

Use a [linear process](linear-process.md) for a single path with no decision. Use a
[swimlane](swimlane.md) when handoffs between owners are central.

## Full example

![Flowchart example](../../assets/types/branching-process/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/branching-process/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Starts and titles the activity diagram. |
| 4–7 | Sets flat strokes, common text and arrow color. |
| 8–11 | Styles ordinary action cards with a shared fill, border, and text color. |
| 12–15 | Gives decision diamonds distinct colors and styles the start and stop nodes. |
| 16 | Closes the activity style block. |
| 18–19 | Starts the flow and records the parcel scan before the loop. |
| 20 | Opens the repeat region so the scan is outside the retry. |
| 21 | Checks the delivery address on every pass. |
| 22 | Puts the request and wait on the back edge using `backward`. |
| 23 | Tests the address. Invalid takes the correction branch and returns to the check. Valid exits the loop. |
| 24–26 | Sends the parcel to Dispatch, terminates, and closes the diagram. |
