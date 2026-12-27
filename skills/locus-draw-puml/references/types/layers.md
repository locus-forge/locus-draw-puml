# Layer stack

[All examples](../index.md) · [Full source](../../assets/types/layers/plantuml.puml) · [Native PNG](../../assets/types/layers/plantuml.png)

## When to use it

Group components by abstraction level, choose a single reading direction and label
the calls between levels. Place each component in just one layer.

## Minimal source

```plantuml
@startuml
package Application {
  component API
}
package Persistence {
  database Store
}
API -down-> Store : query
@enduml
```

## Limits

The gaps between layers have no quantitative scale. Explain deliberate dependencies
that skip a layer.

## Related types

Use C4 components to inspect collaboration inside one runtime. [Read the related
syntax](c4-component.md).

## Full example

![Layer stack example](../../assets/types/layers/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/layers/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Lay the runtime stack out from top to bottom. |
| 3–8 | Place the UI and request handler in their respective layers. |
| 9–11 | Put the index behind its persistence boundary. |
| 12–13 | Name the contract at each layer crossing. |
| 14 | Close the source. |
