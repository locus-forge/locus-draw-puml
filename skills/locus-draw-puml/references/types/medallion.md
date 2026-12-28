# Medallion architecture

[All examples](../index.md) · [Full source](../../assets/types/medallion/plantuml.puml) · [Native PNG](../../assets/types/medallion/plantuml.png)

## When to use it

Name the bronze, silver and gold stores. Put access scope on each tier and the
required validation step on the link entering the next tier.

## Minimal source

```plantuml
@startuml
database "Bronze: raw" as B
database "Silver: clean" as S
database "Gold: totals" as G
B --> S : validate
S --> G : reconcile
@enduml
```

## Limits

The labels document permissions. Check the underlying access policy before using the
diagram as evidence.

## Related types

Use a data flow to show individual payloads and consumers. [Read the related
syntax](data-flow.md).

## Full example

![Medallion architecture example](../../assets/types/medallion/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/medallion/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Keep the storage tiers in data-flow order. |
| 3–5 | Make purpose and reader permissions explicit in the tier labels. |
| 6–7 | Give each transition the quality condition required before publication. |
| 8 | Close the source. |
