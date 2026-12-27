# Architecture delta

[All examples](../index.md) · [Full source](../../assets/types/architecture-delta/plantuml.puml) · [Native PNG](../../assets/types/architecture-delta/plantuml.png)

## When to use it

Put the same path in two snapshots. Use a stable key in the label for each
continuing service, a unique alias for each occurrence and a short ledger for
additions, removals and changed interfaces.

## Minimal source

```plantuml
@startuml
package Before {
  [API] as before
  before --> [Legacy] : batch
}
package After {
  [API] as after
  after --> [Search] : stream
}
@enduml
```

## Limits

The hidden link controls ordering only. Use visible marks for additions and removals
so both states remain legible in grayscale.

## Related types

Use C4 components to inspect one snapshot inside a running unit. [Read the related
syntax](c4-component.md).

## Full example

![Architecture delta example](../../assets/types/architecture-delta/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/architecture-delta/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2–3 | Use paired snapshots of the same path. |
| 4–8 | In the first snapshot API submits work to the legacy indexer. |
| 9–13 | Repeat the stable API identity and show the new streaming destination. |
| 14–18 | Keep the snapshots ordered and spell out the three changes. |
| 19 | Close the source. |
