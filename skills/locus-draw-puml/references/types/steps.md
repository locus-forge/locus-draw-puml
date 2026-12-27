# Numbered steps

[All examples](../index.md) · [Full source](../../assets/types/steps/plantuml.puml) · [Native PNG](../../assets/types/steps/plantuml.png)

## When to use it

Give each action a number, an imperative caption and a short explanation. Icons can
reinforce the meaning, but preserve the wording when the documentation host uses a
limited font set.

## Minimal source

```plantuml
@startuml
rectangle "1. Draft" as D
rectangle "2. Verify" as V
D -right-> V
@enduml
```

## Limits

The numbers establish order. Equal spacing carries no duration.

## Related types

Use a linear process for an operational path with explicit entry and exit. [Read the
related syntax](linear-process.md).

## Full example

![Numbered steps example](../../assets/types/steps/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/steps/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2–3 | Lay the numbered cards out in reading order. |
| 4 | A file icon identifies the editable starting point. |
| 5–6 | The list icon identifies the review, and the check marks the delivery step. |
| 7–8 | Connect the three actions into one unbranched sequence. |
| 9 | Close the source. |
