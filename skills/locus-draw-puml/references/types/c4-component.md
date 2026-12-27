# C4 components

[All examples](../index.md) · [Full source](../../assets/types/c4-component/plantuml.puml) · [Native PNG](../../assets/types/c4-component/plantuml.png)

## When to use it

Open one container and show how its components share the work. Keep other
running services outside that container and external systems beyond the system
boundary. Follow the message from Job Input down to Delivery Adapter, then
across both boundaries to SMS Gateway.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Component>
UpdateRelStyle("#000000", "#52647A")
UpdateElementStyle("external_system", $bgColor="#576B7D")
<style>
.component {
  MinimumWidth 212
}
</style>
System_Boundary(notifications, "Notification Service") {
  Container_Boundary(worker, "Notification Worker") {
    Component(formatter, "Message Formatter", "", "Prepares content")
    Component(adapter, "Delivery Adapter", "", "Sends content")
  }
}
System_Ext(gateway, "SMS Gateway")
Rel(formatter, adapter, "Passes content")
Rel(adapter, gateway, "Sends content", "HTTPS")
@enduml
```

## Limits

Give peer components the same rectangular shape, width and height. Start with
a shared minimum width and matching line counts. Compare the rendered frames
and check the longest label for clipping. Longer text can still expand a frame.
People, stores, external systems and boundaries keep their own shapes and
sizes. Include only verified technology and protocol names.

## Related types

Use [C4 containers](c4-container.md) for separate deployments or a
[sequence](sequence.md) for the timing of calls and replies. Before changing
an existing component view, [trace the affected paths](../authoring.md).

## Full example

![Three worker components pass the message down to the external SMS Gateway.](../../assets/types/c4-component/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-component/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Open the diagram and load the C4 component library. |
| 4–7 | Title the delivery flow, remove shadows, mute the external system fill and set black labels on slate arrows. |
| 9–13 | Set `MinimumWidth 212` for components. Each description fits on one line here. Check both dimensions after changing the text. |
| 15–21 | Nest Notification Worker inside Notification Service. Declare the three components in delivery order, keeping the technology argument empty so the description occupies the fourth slot. |
| 22 | Put SMS Gateway outside both boundaries. |
| 24–26 | Pass the message down the chain. Wrap the middle label inside the worker and specify HTTPS only on the external call. |
| 27 | Close the diagram. |
