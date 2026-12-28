# Story map

[All examples](../index.md) · [Full source](../../assets/types/story-map/plantuml.puml) · [Native PNG](../../assets/types/story-map/plantuml.png)

## When to use it

Arrange activities across the top. Put one complete usable path in the first row,
mark the release cut and place follow-up work below it.

## Minimal source

```plantuml
@startsalt
{#
Release | Find | Book
First | Search | One seat
RELEASE CUT | --- | ---
Later | Saved search | Group booking
}
@endsalt
```

## Limits

Moving down a column changes the planned release. Moving across a row follows the
journey.

## Related types

Use a staged process for how work flows through a single scenario. [Read the related
syntax](staged-process.md).

## Full example

![Story map example](../../assets/types/story-map/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/story-map/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Salt source. |
| 2–3 | Divide the map into narrative steps and release rows. |
| 4 | Read the activities across the top. |
| 5 | A first-release slice includes a basic story for every activity. |
| 6–8 | Label the release cut and put later stories below it. |
| 9 | Close the source. |
