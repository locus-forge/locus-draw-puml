# Sequence

[All examples](../index.md) · [Full source](../../assets/types/sequence/plantuml.puml) · [Native PNG](../../assets/types/sequence/plantuml.png)

## When to use it

Use one lifeline per participant and one main caption per message. Read
calls and replies from top to bottom. In this successful reservation,
only Reservation API calls Inventory. It needs the returned hold token
before it can confirm the hold.

## Minimal source

```plantuml
@startuml
title Sequence · Reserve a seat
hide footbox
participant "Client" as client
participant "Reservation API" as reservation_api
client -> reservation_api : Reserve seat
reservation_api --> client : Reservation number
legend
Solid arrow = call  ·  Dashed arrow = reply
Vertical dashes = lifeline
API = application programming interface
endlegend
@enduml
```

## Limits

Use solid filled tips for calls (->), dashed lines for replies (-->) and
open tips for asynchronous sends (->>). Keep a print font and dashed
lifelines unless a different style is requested. A self-message is local
work. Use loop for repetition. Split long traces at phase boundaries
and preserve the caller, guard and outcome across the split.

## Related types

Use a [data flow](data-flow.md) to trace payloads or a [swimlane](swimlane.md)
for activity owners. Open [C4 Dynamic](c4-dynamic.md) for a complete
example of `group`, `alt/else`, `par`, a self-message, an asynchronous
send and a note. [Check the sender and outcome](../architecture.md) in the export.

## Full example

![Client requests a seat. Reservation API obtains a hold token, confirms it with Inventory and returns the reservation number to Client.](../../assets/types/sequence/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/sequence/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Name the view and the reservation scenario. |
| 4–6 | Use flat fills and a compact print font. |
| 7–13 | Set the arrow, lifeline, box and text colors. |
| 14–15 | Hide repeated headers and number the messages in this linear exchange. Keep numbers out of permanent references. |
| 17–19 | Declare stable aliases with the API between Client and Inventory. |
| 21–22 | Client calls the API. Only the API asks Inventory to hold a seat. |
| 23–24 | Inventory returns a token with a dashed reply. The API uses that token in a second call. |
| 25–26 | Inventory confirms to the API. The API returns a reservation number to Client. |
| 28–31 | Explain the lines, abbreviation and reading order inside the image. |
| 32 | Close the diagram. |
