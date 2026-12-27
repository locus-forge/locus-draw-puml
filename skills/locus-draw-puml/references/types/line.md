# Line chart

[All examples](../index.md) · [Full source](../../assets/types/line/plantuml.puml) · [Native PNG](../../assets/types/line/plantuml.png)

## When to use it

Use elapsed time on the horizontal axis. Break the series when a measurement is
missing and resume it at the next observation using the same color.

## Minimal source

```plantuml
@startchart
x-axis 0 --> 12
y-axis 0 --> 40
line "Queue" [(0,8),(2,14),(12,24)]
@endchart
```

## Limits

A connected segment suggests continuity. Preserve gaps and identify them in a
caption.

## Related types

Use scatter for independent observations with no continuity between them. [Read the
related syntax](scatter.md).

## Full example

![Line chart example](../../assets/types/line/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/line/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the chart source. |
| 2–4 | Put elapsed days on a numeric axis and keep the count axis horizontal in the heading. |
| 5–6 | Draw the first series only over observed intervals. Split at the missing reading on day five. |
| 7 | Use a second color for the continuous comparison series. |
| 8 | Map each color to its queue and explain why the blue line breaks. |
| 9 | Close the source. |
