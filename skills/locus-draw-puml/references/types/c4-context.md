# C4 context

[All examples](../index.md) · [Full source](../../assets/types/c4-context/plantuml.puml) · [Native PNG](../../assets/types/c4-context/plantuml.png)

## When to use it

Start with the person who initiates the work. Give the system in scope a short
responsibility and name each outside dependency. Label every relationship with an
action from the caller’s perspective.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Context>
Person(visitor, "Visitor")
System(portal, "Permit Portal")
Rel(visitor, portal, "Submits details")
@enduml
```

## Limits

The C4 library supplies the person glyph and card sizes. Check that the host
bundles C4 and allows standard includes. This example reads left to right
so both external calls can branch from the same portal.

## Related types

Use [C4 containers](c4-container.md) to open the system or a [sequence](sequence.md)
to show message order.

## Full example

![C4 context example](../../assets/types/c4-context/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-context/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Opens a UML diagram. |
| 2 | Loads the standard C4 context macros for people, systems, and relations. |
| 4 | Names the service the view explains. |
| 5 | Sets the preferred left-to-right reading direction for the C4 layout. |
| 6 | Removes shadows from the system cards. |
| 7 | Gives external systems a muted fill to distinguish them from the portal. |
| 8 | Overrides C4's default `#666666` gray relation labels with crisp black text and slate-gray arrows. |
| 10 | Declares the initiating human as the alias `visitor`. |
| 11 | Makes `portal` the focus and states its purpose in a short description. |
| 12 | Places Identity Registry outside the system in scope. |
| 13 | Places Mail Relay outside the same scope. |
| 15 | Draws the Visitor-to-Portal submission. |
| 16 | Draws the verification request from the Portal to Identity Registry. |
| 17 | Draws permit delivery from the Portal through Mail Relay. |
| 18 | Closes the diagram. |
