# Timeline

[All examples](../index.md) · [Full source](../../assets/types/timeline/plantuml.puml) · [Native PNG](../../assets/types/timeline/plantuml.png)

## When to use it

Put the project start and milestones on a common calendar axis. Give simultaneous
events their own rows to prevent label collisions.

## Minimal source

```plantuml
@startgantt
Project starts 2026-03-02
[Pilot] happens 2026-03-03
[Review] happens 2026-03-10
@endgantt
```

## Limits

The example uses calendar days. Verify the scale and actual dates if you change the
period or work calendar.

## Related types

Use Gantt when activities occupy intervals or depend on one another. [Read the
related syntax](gantt.md).

## Full example

![Timeline example](../../assets/types/timeline/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/timeline/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Gantt source. |
| 2–3 | Anchor the timeline and daily scale in March. |
| 4–6 | Give two distinct events the same date, and a later event a different one. |
| 7 | Close the source. |
