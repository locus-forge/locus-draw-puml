# C4 context

[All examples](../index.md) · [Full source](../../assets/types/c4-context/plantuml.puml) · [Native PNG](../../assets/types/c4-context/plantuml.png)

## When to use it

Show one software system and the people and neighboring systems that
interact with it directly. Name the role of each participant. Here the
visitor submits details to Permit Portal, which calls two external systems.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Context>
title C4 system context · Permit Portal
HIDE_PERSON_SPRITE()
UpdateRelStyle("#000000", "#52647A")
Person(visitor, "Visitor", "Applies for a permit")
System(portal, "Permit Portal", "Issues visitor permits")
Rel(visitor, portal, "Submits visitor details")
skinparam LegendFontColor #20384D
skinparam LegendBackgroundColor #F1F5F9
legend
Dark blue = person  ·  Blue = system
Arrow = request
endlegend
@enduml
```

## Limits

Keep implementation details and protocol names for closer views. Check
that the host allows the built-in C4 include. A custom legend needs dark
text on a light background after that include. Keep the type labels for
readers who cannot distinguish the fills.

## Related types

Follow the same visitor and systems through [C4 Dynamic](c4-dynamic.md).
Use [C4 containers](c4-container.md) to open a system.
[Review a series](../architecture.md) before exporting.

## Full example

![A visitor applies to Permit Portal, which asks Identity Registry to verify details and Mail Relay to send the permit.](../../assets/types/c4-context/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-context/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Open the diagram and load the bundled C4 context definitions. |
| 4 | Name the view and the system in scope. |
| 5–8 | Use a text role instead of a person image, route arrows in straight segments and contrast external systems and links. |
| 10–11 | Describe the applicant and the service responsible for issuing permits. |
| 12–13 | Distinguish verification by Identity Registry from delivery by Mail Relay. |
| 15–17 | Trace the submission and the two requests made by the portal. These dependencies do not specify an execution order. |
| 19–24 | Set contrasting legend colors after the include. Explain the fills and the direction of requests. |
| 25 | Close the diagram. |
