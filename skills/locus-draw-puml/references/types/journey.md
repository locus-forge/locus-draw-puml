# User journey

[All examples](../index.md) · [Full source](../../assets/types/journey/plantuml.puml) · [Native PNG](../../assets/types/journey/plantuml.png)

## When to use it

Use a stage per Salt column. Align each action with the visitor’s experience and a
short quote that explains it. Identify the source of actual feedback when
documenting research.

## Minimal source

```plantuml
@startsalt
{#
Stage | Reserve | Arrive
Action | Book | Check in
Feeling | Unsure | Reassured
}
@endsalt
```

## Limits

The sentiment row is qualitative. Column width encodes neither elapsed time nor
intensity.

## Related types

A staged process emphasizes the actors doing the work at each stage. [Read the
related syntax](staged-process.md).

## Full example

![User journey example](../../assets/types/journey/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/journey/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Salt source. |
| 2–3 | Give the stages and reader perspective a title. |
| 4 | Keep one vertical column for each stage in narrative order. |
| 5–6 | Align actions and corresponding feelings in the same column. |
| 7–8 | Name the evidence behind the moment of uncertainty. |
| 9 | Close the source. |
