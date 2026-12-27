# Sequence

[All examples](../index.md) · [Full source](../../assets/types/sequence/plantuml.puml) · [Native PNG](../../assets/types/sequence/plantuml.png)

## When to use it

Keep one participant per lifeline and one message per row. Give forward calls an
action and replies the returned status or payload. Use autonumber to identify calls,
dashed arrows for replies and open tips for asynchronous messages.

## Minimal source

```plantuml
@startuml
participant Client
participant API
Client -> API : Reserve seat
API --> Client : Reservation number
@enduml
```

## Limits

A self-call represents a local action. A loop fragment represents repetition. Split
long exchanges at phase boundaries and check that each request still has the
intended response.

## Related types

Use a [data flow](data-flow.md) to trace payloads through storage. Use a
[swimlane](swimlane.md) to show who owns each activity.

## Full example

![Sequence example](../../assets/types/sequence/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/sequence/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Opens and titles the exchange. |
| 4–6 | Uses flat fills and sets the shared font and size. |
| 7–13 | Styles message arrows, lifelines, and the participant boxes and their text. |
| 14 | Hides repeated boxes below the lifelines. |
| 15 | Adds a counter to each message so order is visible even across repeated participants. |
| 17 | Puts Client first and gives it the alias used in messages. |
| 18 | Puts Reservation API second, between Client and Inventory. |
| 19 | Puts Inventory third. |
| 21 | Client starts by asking Reservation API to reserve a seat. |
| 22 | Reservation API asks Inventory to hold the seat. |
| 23 | Inventory returns a hold token to Reservation API with a dashed message. |
| 24 | Reservation API uses the token in its second call to Inventory. |
| 25 | Inventory confirms to Reservation API. |
| 26 | Reservation API returns the reservation number to Client. |
| 27 | Closes the diagram. |
