# High-level overview

[All examples](../index.md) · [Full source](../../assets/types/high-level/plantuml.puml) · [Native PNG](../../assets/types/high-level/plantuml.png)

## When to use it

Show one path from source to result. Put the work inside one cluster boundary and
keep only the units necessary to explain the transformation.

## Minimal source

```plantuml
@startuml
node Cluster {
  component Ingest
  database Store
}
Orders --> Ingest
Ingest --> Store
Store --> Reports
@enduml
```

## Limits

The overview omits replica count and host placement. Check the actual ingest and
publishing steps before treating a data source as a processing service.

## Related types

Use a data flow for the contents of individual transfers. [Read the related
syntax](data-flow.md).

## Full example

![High-level overview example](../../assets/types/high-level/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/high-level/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Follow the dataset from the producer to its consumer. |
| 3–4 | Keep the source and reader outside the cluster. |
| 5–8 | Name the execution and storage units inside the data cluster. |
| 9–11 | Show the dataset at each handoff. |
| 12 | Close the source. |
