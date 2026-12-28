# Staged process

[All examples](../index.md) · [Full source](../../assets/types/staged-process/plantuml.puml) · [Native PNG](../../assets/types/staged-process/plantuml.png)

## When to use it

Use one axis for stages and one for ownership. Name the artifact on the handoff
arrow. Show both the guard and the destination of a return path.

## Minimal source

```plantuml
@startdot
digraph staged {
  graph [rankdir=LR, newrank=true]
  subgraph cluster_intake { label="Intake"; receive; intake_gap [style=invis]; }
  subgraph cluster_repair { label="Repair"; repair_gap [style=invis]; diagnose; }
  { rank=same; receive; repair_gap; }
  { rank=same; intake_gap; diagnose; }
  receive -> diagnose [label="Return ticket"];
}
@enddot
```

## Limits

DOT requires Graphviz. Keep invisible layout cells distinct from real activities.
Update each rank and alignment chain when inserting a stage.

## Related types

Use a [swimlane](swimlane.md) if flow alone supplies enough order and the reader
does not need stage columns. Use [sequence](sequence.md) when messages and their
temporal order are the main story.

## Full example

![Staged process example](../../assets/types/staged-process/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/staged-process/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Sends a directed DOT graph to Graphviz through PlantUML. |
| 3–7 | Left-aligns the title at the top, turns ranks into columns with `rankdir=LR`, shares ranks across clusters with `newrank`, and sets spline routing, spacing and canvas padding. |
| 8–12 | Gives every stage a compact rounded box with consistent typography. |
| 13–16 | Styles visible links and their arrows and labels. |
| 18–21 | Opens Intake's owner band and styles its title and outline. |
| 22–25 | Gives Intake the Receive and Register stages. Reserves five unused owner cells for alignment. |
| 26–29 | Opens Repair's band with the same visual treatment. |
| 30–36 | Reserves four empty cells and places Diagnose, Repair and Pack at stages three, four and six. |
| 37–40 | Opens Quality's band with the shared style. |
| 41–45 | Reserves empty cells and places Inspect in stage five and Release in stage seven. Their colors distinguish a decision and result. |
| 48–53 | Hides every placeholder so the empty matrix cells influence layout without adding activities. |
| 55–61 | Assigns a common rank to each column of three cells, one from each owner band. The seven statements define stages one through seven. |
| 63–69 | Invisible weighted edges order the columns separately in each lane. The last chain also orders lanes at the first rank. |
| 71–74 | Connects Receive to Register, hands the Return ticket to Diagnose, then goes through Repair to Inspect. |
| 75–76 | On Pass, proceeds to Pack and hands the packed item to Release. |
| 77–78 | On failure, routes back from Inspect to Diagnose using south ports. `constraint=false` keeps this return from reversing stage ranks. |
| 79–80 | Closes the DOT graph and the PlantUML block. |
