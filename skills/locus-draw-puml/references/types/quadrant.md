# Quadrant chart

[All examples](../index.md) · [Full source](../../assets/types/quadrant/plantuml.puml) · [Native PNG](../../assets/types/quadrant/plantuml.png)

## When to use it

Use two independent numeric scores. Mark each threshold on its axis, name the four
regions and explain what happens to a point on a boundary.

## Minimal source

```plantuml
@startchart
x-axis 0 --> 10
y-axis 0 --> 10
line [(5,0),(5,10)]
line [(0,5),(10,5)]
scatter [(2,7)]
@endchart
```

## Limits

The example leaves the boundary case visible. Specify a tie rule before assigning it
to a group.

## Related types

Use scatter when observing two variables without decision thresholds. [Read the
related syntax](scatter.md).

## Full example

![Quadrant chart example](../../assets/types/quadrant/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/quadrant/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the chart source. |
| 2–4 | Use independent scores on a common zero-to-ten scale. Put the vertical measure in the title to keep text horizontal. |
| 5–6 | Draw the decision thresholds at five on both axes. |
| 7–9 | Place three projects at their scored coordinates and name them in the legend. |
| 10–15 | Label all four regions, and explain the point exactly on the threshold. |
| 16 | Close the source. |
