# Requirement traceability

[All examples](../index.md) · [Full source](../../assets/types/requirement-traceability/plantuml.puml) · [Native PNG](../../assets/types/requirement-traceability/plantuml.png)

## When to use it

Use stable requirement, design and test IDs. Label each link with the type of
evidence and show a missing artifact explicitly.

## Minimal source

```plantuml
@startuml
rectangle R1
rectangle Decision
rectangle Test
R1 --> Decision
Decision --> Test
rectangle "R2: no evidence" as R2
@enduml
```

## Limits

A gap means that evidence is absent from this snapshot. Record a failed test as a
separate finding.

## Related types

A task tree shows how work breaks down. Traceability follows evidence across
different kinds of records. [Read the related syntax](task-tree.md).

## Full example

![Requirement traceability example](../../assets/types/requirement-traceability/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/requirement-traceability/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Arrange requirements, decisions and tests in reading order. |
| 3–6 | List two stable requirement IDs and name the observed gap at its source. |
| 7–9 | Separate the design decision from its passing verification. |
| 10–12 | Trace the supported chain. A dashed link identifies missing evidence. |
| 13 | Close the source. |
