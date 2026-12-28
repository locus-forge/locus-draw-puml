# Data platform integration

[All examples](../index.md) · [Full source](../../assets/types/dp-integration/plantuml.puml) · [Native PNG](../../assets/types/dp-integration/plantuml.png)

## When to use it

Put ingest and publishing inside the platform boundary. Label incoming feeds with
source events and outgoing feeds with the dataset each consumer receives.

## Minimal source

```plantuml
@startuml
package Platform {
  component Core
}
Orders --> Core
Invoices --> Core
Core --> Finance
Core --> Operations
@enduml
```

## Limits

Arrow width is uniform. Add throughput or latency explicitly if those figures
matter.

## Related types

Use a data flow to trace a particular dataset through processing steps. [Read the
related syntax](data-flow.md).

## Full example

![Data platform integration example](../../assets/types/dp-integration/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/dp-integration/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Read upstream producers on the left and downstream consumers on the right. |
| 3–6 | Declare both source feeds and both consumers. |
| 7–11 | Keep ingestion and publication inside the platform boundary. |
| 12–15 | Label each feed and output so shared endpoints remain unambiguous. |
| 16 | Close the source. |
