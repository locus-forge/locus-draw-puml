# C4 Dynamic

[All examples](../index.md) · [Full source](../../assets/types/c4-dynamic/plantuml.puml) · [Native PNG](../../assets/types/c4-dynamic/plantuml.png)

## When to use it

Follow one application for a visitor permit. Reuse the people and systems
from the static context. Here the portal checks identity before issuing a
permit. After approval two independent tasks can return the printable permit
and queue email in either order.

## Minimal source

```plantuml
@startuml
title C4 Dynamic · Permit Portal · Issue a visitor permit
hide footbox
actor "Visitor" as visitor
participant "Permit Portal" as portal
participant "Identity Registry" as identity
visitor -> portal : Submit details
portal -> identity : Check visitor
identity --> portal : Match result
alt Identity verified
  portal -> portal : Issue permit
  portal --> visitor : Printable permit
else No match
  portal --> visitor : Request rejected
end
legend
Figure = person  ·  Boxes = systems  ·  Vertical dashes = lifelines
Solid arrow = call  ·  Dashed arrow = reply
Loopback = local step  ·  alt = one outcome
endlegend
@enduml
```

## Limits

Use a named group for a phase, alt for mutually exclusive paths and par
only for concurrent work. If email depends on the browser response, replace
par with ordered messages. A queued email does not prove delivery. Include
only the outcome supported by the evidence.

## Related types

Return to [C4 context](c4-context.md) to check all four participants.
Use [Sequence](sequence.md) for a linear exchange.
[Review the scenario](../architecture.md) against the implementation.

## Full example

![The portal rejects an identity mismatch. On a match it issues a permit, then returns it to the visitor and queues email in parallel.](../../assets/types/c4-dynamic/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-dynamic/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–3 | Name the C4 scenario and suppress the repeated headers below the lifelines. |
| 4–13 | Choose print text and contrasting call arrows, vertical lifelines and participant boxes. |
| 15–18 | Reuse the visitor, portal, identity and mail aliases from the context view. The actor symbol distinguishes the person. |
| 20 | Start with the visitor's submission to the portal. |
| 21–24 | Use `group` to name the verification phase. The registry returns the match result to the portal. |
| 25–26 | Open `alt` with the success guard. The portal issues the permit in a self-message. |
| 27–29 | Use `par` for independent tasks. Its `else` separates concurrent branches. The browser receives a reply. |
| 30–32 | Send email work asynchronously with `->>`. A note states the limit on delivery evidence. Close the parallel fragment. |
| 33–35 | The outer `else` selects the rejection path. It sends no email. Close the alternative. |
| 37–42 | Explain roles, lifelines, calls, replies, asynchronous sends, notes and branch semantics. |
| 43 | Close the diagram. |
