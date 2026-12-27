# Gantt chart

[All examples](../index.md) · [Full source](../../assets/types/gantt/plantuml.puml) · [Native PNG](../../assets/types/gantt/plantuml.png)

## When to use it

Set a common project start and time scale. Use task durations for intervals,
dependency-driven starts for sequential work and a dated milestone for an event with
no duration.

## Minimal source

```plantuml
@startgantt
Project starts 2026-05-04
[Draft] lasts 2 days
[Review] lasts 2 days
[Review] starts at [Draft]'s end
@endgantt
```

## Limits

Check whether weekends and holidays count. An independently dated milestone can
conflict with a delayed predecessor.

## Related types

Use a [task tree](task-tree.md) when the reader needs a hierarchy of work. Use a
[staged process](staged-process.md) when the sequence of handoffs and ownership
matter more than calendar dates.

## Full example

![Gantt chart example](../../assets/types/gantt/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/gantt/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–4 | Starts a native Gantt diagram titled Handbook release and sets the project start and daily scale. |
| 6–7 | Gives Draft and Review two days each. |
| 8 | Starts Review after Draft, which draws a dependency between the bars. |
| 9–10 | Places the independent Publish milestone on May 8 and closes the diagram. |
