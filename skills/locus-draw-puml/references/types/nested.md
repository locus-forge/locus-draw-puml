# Nested systems

[All examples](../index.md) · [Full source](../../assets/types/nested/plantuml.puml) · [Native PNG](../../assets/types/nested/plantuml.png)

## When to use it

Nest packages to show the owner and system around each service. Connect the services
so the reader can follow the call out of one boundary into the other.

## Minimal source

```plantuml
@startuml
package Service {
  package Billing {
    rectangle Worker
  }
}
Worker --> Partner
@enduml
```

## Limits

Nesting signals containment. Use a deployment view if the reader needs host
instances, network ports or replicas.

## Related types

Use C4 containers to explain execution and deployment responsibilities. [Read the
related syntax](c4-container.md).

## Full example

![Nested systems example](../../assets/types/nested/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/nested/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Read outward from the checkout worker to the tax provider. |
| 3–7 | Put the worker inside Billing, itself inside Commerce. |
| 8–10 | Give the tax provider its own external boundary. |
| 11 | The request crosses both the billing and commerce boundaries. |
| 12 | Close the source. |
