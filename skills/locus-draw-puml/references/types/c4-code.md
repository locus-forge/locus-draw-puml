# C4 Code

[All examples](../index.md) · [Full source](../../assets/types/c4-code/plantuml.puml) · [Native PNG](../../assets/types/c4-code/plantuml.png)

## When to use it

Show the implementation of one important or complex component on demand.
Here a proposed design for Message Formatter in Notification Worker uses a
template to turn a message body into prepared text.

## Minimal source

```plantuml
@startuml
title C4 Code · Message Formatter (proposed)
hide circle
hide empty members
skinparam classAttributeIconSize 0
class MessageFormatter {
  + format(body: String): PreparedText
}
class PreparedText {
  + text: String
}
MessageFormatter ..> PreparedText : creates
legend
Box = class  ·  + = public member
Dashed arrow = dependency
endlegend
@enduml
```

## Limits

Identify the parent component and the operation that needs explaining.
For an existing implementation, generate the relevant types from current
source when possible. Keep only the methods, fields, functions or tables
needed for that question. These illustrative classes make no claim about
the language deployed in Notification Worker.

## Related types

Return to the Message Formatter card in [C4 components](c4-component.md).
For a wider range of type relationships, see [UML class](uml-class.md).
[Check the scope](../architecture.md) before treating a class view as C4 Code.

## Full example

![The proposed MessageFormatter class calls MessageTemplate to render a body and creates a PreparedText value.](../../assets/types/c4-code/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-code/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–3 | Name Message Formatter as the component in scope and identify the design as a proposal inside Notification Worker. |
| 4–7 | Show visibility marks as text, omit empty compartments and classifier icons, and keep dependency tips legible. |
| 9–11 | Show the format operation and its return type on the implementing class. |
| 12–14 | Show the template operation used to render a message body. |
| 15–17 | Keep only the field needed to explain the prepared result. |
| 19–20 | Point from the formatter to the template it uses and the value it creates. These are dependencies, without timing. |
| 22–25 | Explain class boxes, public members, operations and dependency direction. |
| 26 | Close the diagram. |
