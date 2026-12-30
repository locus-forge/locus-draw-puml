# C4 components

[All examples](../index.md) · [Full source](../../assets/types/c4-component/plantuml.puml) · [Native PNG](../../assets/types/c4-component/plantuml.png)

## When to use it

Open one container. Follow the message from Job Input through Message
Formatter to Delivery Adapter inside Notification Worker. Only the adapter
sends text to the external SMS Gateway.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Component>
title C4 components · Notification Worker
UpdateRelStyle("#000000", "#52647A")
UpdateElementStyle("external_system", $bgColor="#576B7D")
<style>
.component {
  MinimumWidth 224
}
</style>
System_Boundary(notifications, "Notification Service") {
  Container_Boundary(worker, "Notification Worker") {
    Component(formatter, "Message Formatter", "Technology unconfirmed", "Prepares message text")
    Component(delivery_adapter, "Delivery Adapter", "Technology unconfirmed", "Sends prepared text")
  }
}
System_Ext(sms_gateway, "SMS Gateway", "Delivers text messages")
Rel(formatter, delivery_adapter, "Passes prepared\ntext")
Rel(delivery_adapter, sms_gateway, "Submits text", "HTTPS")
skinparam LegendFontColor #20384D
skinparam LegendBackgroundColor #F1F5F9
legend
Dashed frames = system and its container
Blue = component  ·  Gray = external system
Arrow = handoff  ·  SMS = text message
HTTPS = secure web requests
endlegend
@enduml
```

## Limits

Use verified technologies. This example leaves all three implementations
explicitly unconfirmed. Check the protocol at the service boundary.
Give peer components equal rectangular frames, a shared minimum width and
matching line counts. Compare both dimensions after rendering. Longer
text can still expand a frame.

## Related types

Open Message Formatter in [C4 Code](c4-code.md). Use [C4 containers](c4-container.md)
for applications and stores or a [sequence](sequence.md) for order.
When editing, [trace the affected paths](../authoring.md) and
[check the export](../architecture.md).

## Full example

![Inside Notification Worker, Job Input sends the message through Message Formatter to Delivery Adapter. The adapter calls SMS Gateway over HTTPS.](../../assets/types/c4-component/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-component/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Open the diagram with the standard C4 component library. |
| 4–7 | Name the container and level. Set the external system fill and the relationship contrast. |
| 9–13 | Give peer components a common minimum width. Check both dimensions with the actual labels. |
| 15–16 | Place Notification Worker inside Notification Service. |
| 17–21 | Give each component a stable alias, an explicit technology gap and a responsibility. Close both boundaries. |
| 22 | Keep SMS Gateway outside the system. |
| 24–26 | Trace two local handoffs and the adapter's external HTTPS request. No other component calls the gateway. |
| 28–35 | Use a dark legend on a pale background. Explain frames, colors, arrows and abbreviations. |
| 36 | Close the diagram. |
