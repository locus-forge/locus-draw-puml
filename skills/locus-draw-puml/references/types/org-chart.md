# Organization chart

[All examples](../index.md) · [Full source](../../assets/types/org-chart/plantuml.puml) · [Native PNG](../../assets/types/org-chart/plantuml.png)

## When to use it

Show direct reporting with plain lines from the manager. Use a labeled dashed arrow
between peers for the operational escalation route.

## Minimal source

```plantuml
@startuml
rectangle Director
rectangle Support
rectangle Platform
Director -- Support
Director -- Platform
Support ..> Platform : escalate
@enduml
```

## Limits

Escalation can bypass the reporting hierarchy. Label exceptions so the reader can
distinguish authority from incident response.

## Related types

Use a task tree for decomposing work into subtasks. [Read the related
syntax](task-tree.md).

## Full example

![Organization chart example](../../assets/types/org-chart/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/org-chart/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2 | Set the direction of formal reporting. |
| 3–5 | Name the director and two reporting teams. |
| 6–7 | Use solid links for direct reports. |
| 8 | A distinct horizontal dashed arrow routes incidents between teams. |
| 9 | Close the source. |
