# Bar chart

[All examples](../index.md) · [Full source](../../assets/types/bar/plantuml.puml) · [Native PNG](../../assets/types/bar/plantuml.png)

## When to use it

Use one count unit and a shared zero baseline. Keep values in the same order as the
category labels and include the numbers when precise comparison matters.

## Minimal source

```plantuml
@startchart
x-axis [Help, Setup]
y-axis 0 --> 20
bar "Resolved" [5, 15] labels
@endchart
```

## Limits

These counts are nonnegative. Check the axis range after changing the largest value.

## Related types

Use Gantt for bars whose position and length describe work on a calendar. [Read the
related syntax](gantt.md).

## Full example

![Bar chart example](../../assets/types/bar/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/bar/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the chart source. |
| 2–4 | Label the category axis and set a count scale starting at zero. |
| 5 | Encode the three counts as bars and label their exact values. |
| 6 | Close the source. |
