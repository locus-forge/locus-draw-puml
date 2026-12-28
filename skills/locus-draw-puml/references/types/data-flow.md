# Data flow

[All examples](../index.md) · [Full source](../../assets/types/data-flow/plantuml.puml) · [Native PNG](../../assets/types/data-flow/plantuml.png)

## When to use it

Trace the payload from origin to transformation, storage and consumer. Name the data
on each edge and distinguish a persistent store from a processing step.

## Minimal source

```plantuml
@startuml
rectangle "Sensor Hub" as sensor
rectangle "Normalizer" as normalize
database "Reading Store" as store
sensor -right-> normalize : Raw samples
normalize -right-> store : Calibrated readings
@enduml
```

## Limits

Direction hints influence layout. The arrows follow data movement, which can be
opposite to the request a reader sends to a store.

## Related types

Use a [linear process](linear-process.md) for the order of work or a
[sequence](sequence.md) for requests and replies.

## Full example

![Data flow example](../../assets/types/data-flow/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/data-flow/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Opens and titles the data flow. |
| 4–7 | Defines the shared flat appearance, font, and arrow color. |
| 8–13 | Gives source, transformation, and consumers a common rectangular style. |
| 14–18 | Gives the store its own fill and outline while keeping the same text color. |
| 20 | Declares Sensor Hub as the source. |
| 21 | Declares Normalizer and wraps its transformation below its name. |
| 22 | Uses `database` to show that calibrated readings persist in a store. |
| 23–24 | Defines the Dashboard and Alert Service as separate consumers. |
| 26 | Raw samples go from Sensor Hub to Normalizer. |
| 27 | Calibrated readings go from Normalizer to Reading Store. |
| 28 | The Dashboard reads stored readings from Reading Store. The arrow points in the direction the data travels. |
| 29 | Threshold events go directly from Normalizer to Alert Service. The upward direction puts this branch off the main chain. |
| 30 | Closes the diagram. |
