# C4 components

[All examples](../index.md) · [Full source](../../assets/types/c4-component/plantuml.puml) · [Native PNG](../../assets/types/c4-component/plantuml.png)

## When to use it

Open one container and show the responsibilities within it. Give each component a
single purpose. Put external collaborators beyond the system boundary and label
calls that cross it.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Component>
System_Boundary(notifications, "Notification Service") {
  Container_Boundary(worker, "Notification Worker") {
    Component(adapter, "Delivery Adapter", "", "Sends content")
  }
}
System_Ext(gateway, "SMS Gateway")
Rel(adapter, gateway, "Sends content", "HTTPS")
@enduml
```

## Limits

Name only verified technologies. If several components run independently, the
diagram may be mixing component and container levels.

## Related types

Use [C4 container](c4-container.md) for separate deployments. Use
[sequence](sequence.md) when the reader needs the timing or repeated messages
between the parts.

## Full example

![C4 components example](../../assets/types/c4-component/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-component/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Opens a UML diagram and loads C4's component library and boundary helpers. |
| 4–6 | Titles the delivery story, favors left-to-right reading, and disables shadows. |
| 7 | Gives outside systems a muted fill. |
| 8 | Overrides C4's default `#666666` gray relation labels with crisp black text and slate-gray arrows. |
| 10–11 | Opens the system boundary and nests the running worker inside it. |
| 12 | Names Job Input and gives it the ingress responsibility. An empty technology slot keeps the description in the fourth argument. |
| 13 | Gives Message Formatter the content preparation responsibility. |
| 14 | Gives Delivery Adapter the outbound responsibility. |
| 15–17 | Closes both boundaries before declaring the external SMS Gateway. |
| 19 | Routes the input message to the formatter. |
| 20 | Passes prepared content from the formatter to the adapter. |
| 21 | Crosses both boundaries from Delivery Adapter to SMS Gateway over HTTPS. |
| 22 | Closes the diagram. |
