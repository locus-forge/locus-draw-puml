# Scatter plot

[All examples](../index.md) · [Full source](../../assets/types/scatter/plantuml.puml) · [Native PNG](../../assets/types/scatter/plantuml.png)

## When to use it

Give both numeric axes a unit and range. Use another marker or an annotation for
observations at the same coordinate.

## Minimal source

```plantuml
@startchart
x-axis 0 --> 10
y-axis 0 --> 10
scatter "Runs" [(2,3),(8,6)]
@endchart
```

## Limits

The repeated coordinate represents two observations. Omit unmeasured coordinates and
report the omission in the caption.

## Related types

Use a bar chart for one measure grouped into named categories. [Read the related
syntax](bar.md).

## Full example

![Scatter plot example](../../assets/types/scatter/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/scatter/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the chart source. |
| 2–4 | Supply explicit numeric ranges for both measurements. |
| 5 | Position each measured pair independently. |
| 6–7 | Mark a repeated coordinate separately and count omitted measurements in the caption. |
| 8 | Close the source. |
