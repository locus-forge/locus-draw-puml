# IT current state

[All examples](../index.md) · [Full source](../../assets/types/it-state/plantuml.puml) · [Native PNG](../../assets/types/it-state/plantuml.png)

## When to use it

Name the owning team on each boundary and show shared systems once. Label each
active interface with the real payload or schedule.

## Minimal source

```plantuml
@startuml
package "Finance · active" {
  component Ledger
}
database Warehouse
Ledger --> Warehouse : balances
@enduml
```

## Limits

This is an inventory at one point in time. Add an observation date when ownership
may change.

## Related types

Use a C4 context view to focus on system users and neighbors. [Read the related
syntax](c4-context.md).

## Full example

![IT current state example](../../assets/types/it-state/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/it-state/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Arrange the existing landscape from left to right. |
| 3–5 | Name the owning team and mark its production dependency as still active. |
| 6–8 | Identify the second team and the job it operates. |
| 9–11 | Draw the shared dependency once and label both existing interfaces. |
| 12 | Close the source. |
