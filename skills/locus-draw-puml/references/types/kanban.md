# Kanban board

[All examples](../index.md) · [Full source](../../assets/types/kanban/plantuml.puml) · [Native PNG](../../assets/types/kanban/plantuml.png)

## When to use it

Use Salt columns for states. Put the snapshot time and capacity limits in the
headings. Mark the blocked item and state the reason in text.

## Minimal source

```plantuml
@startsalt
{#
Ready | Active (1/1)
Review draft | BLOCKED: account setup
}
@endsalt
```

## Limits

Counts exclude headings and empty positions. Recalculate each column when work
changes state.

## Related types

A swimlane shows handoffs between responsible actors over time. [Read the related
syntax](swimlane.md).

## Full example

![Kanban board example](../../assets/types/kanban/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/kanban/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Salt source. |
| 2–3 | Use a bordered table to hold the state of the board at noon. |
| 4 | Name the states and show occupancy against each work limit. |
| 5–6 | List the tickets under their current state and identify the blocker in words. |
| 7 | Close the board. The empty position is only a layout cell. |
| 8 | Close the source. |
