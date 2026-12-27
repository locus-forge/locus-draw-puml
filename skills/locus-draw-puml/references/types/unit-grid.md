# Unit grid

[All examples](../index.md) · [Full source](../../assets/types/unit-grid/plantuml.puml) · [Native PNG](../../assets/types/unit-grid/plantuml.png)

## When to use it

Represent one percentage point with each cell. Compute the title and fill count from
the same inputs and label the two colors.

## Minimal source

```plantuml
@startuml
legend
  2 of 4 units met target
  |<#5888B5> · |<#5888B5> · |
  |<#E5EAF0> · |<#E5EAF0> · |
endlegend
@enduml
```

## Limits

Use a positive total and a count between zero and that total. The example rounds to
whole percentage points.

## Related types

Use a bar chart to compare values across several categories. [Read the related
syntax](bar.md).

## Full example

![Unit grid example](../../assets/types/unit-grid/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/unit-grid/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2–4 | Declare the count. Round half up to whole percent before replacing it for another sample. |
| 5–7 | Explain the denominator and the two colors. |
| 8–12 | Build ten rows of ten equal cells, traversing left to right within each row. |
| 13–19 | Select the color by the linear index. Equal cell contents preserve equal dimensions. |
| 20–23 | Emit the table row at the start of the line so PlantUML parses its cells, then advance to the next row. |
| 24 | Close the source. |
