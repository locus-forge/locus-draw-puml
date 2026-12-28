# Deployment

[All examples](../index.md) · [Full source](../../assets/types/deployment/plantuml.puml) · [Native PNG](../../assets/types/deployment/plantuml.png)

## When to use it

Place a versioned artifact inside its host and each host inside its deployment zone.
Give replicas distinct aliases. Label communication with the protocol and port.

## Minimal source

```plantuml
@startuml
node "Web host" {
  artifact "Web client" as web
}
node "API host" {
  artifact "Orders API" as api
}
web --> api : HTTPS:443
@enduml
```

## Limits

The arrows connect deployed instances. A logical service relationship alone cannot
establish that a network path is open.

## Related types

Use a [C4 container diagram](c4-container.md) to show the applications, data stores,
and their logical relationships. Use a [sequence diagram](sequence.md) to show when
deployed instances exchange messages.

## Full example

![Deployment example](../../assets/types/deployment/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/deployment/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Opens the diagram and asks PlantUML to lay it out from left to right. |
| 4–5 | Opens the Zone A boundary and places the host `vm-a` inside it. |
| 6–8 | Places instance 1 of Orders API v2.4.1 on `vm-a` and closes the host and zone. |
| 9–10 | Opens the Zone B boundary and places the host `vm-b` inside it. |
| 11–13 | Places instance 2 of the same service version on `vm-b` and closes the host and zone. |
| 15–16 | Connects instance 1 to instance 2 over HTTPS on port 443, then ends the diagram. The aliases identify the two ends. |
