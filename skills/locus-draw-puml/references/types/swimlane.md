# Swimlane

[All examples](../index.md) · [Full source](../../assets/types/swimlane/plantuml.puml) · [Native PNG](../../assets/types/swimlane/plantuml.png)

## When to use it

Use vertical lanes for owners and order actions from top to bottom. Switch lanes at
every handoff, name both outcomes and follow each branch to its end.

## Minimal source

```plantuml
@startuml
|Employee|
start
:Submit claim;
|Manager|
:Review claim;
stop
@enduml
```

## Limits

A lane change indicates a new owner. Give each owner a consistent name so the
renderer reuses the same lane.

## Related types

Use a [branching process](branching-process.md) if ownership is irrelevant. Use a
[staged process](staged-process.md) when both ownership and a separate stage axis
must be visible.

## Full example

![Swimlane example](../../assets/types/swimlane/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/swimlane/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Starts and titles the approval workflow. |
| 4–7 | Sets flat styling and common font and arrow color. |
| 8–12 | Gives each lane a border and a consistent title strip. |
| 13–16 | Sets the fill, outline and lettering for action cards. |
| 17–21 | Distinguishes decision shapes and styles start and end nodes. |
| 23–25 | Declares the columns in Employee, Manager, Finance order. |
| 26–28 | Selects Employee again, starts there, and submits the claim. |
| 29–30 | Hands work to Manager to review the claim. |
| 31 | Tests the review outcome. The first branch carries the Declined guard. |
| 32–34 | Switches to Employee for the decline notification and ends that branch there. |
| 35–38 | Starts the Approved branch, switches to Finance, records reimbursement, and ends. |
| 39–40 | Closes the conditional and the diagram. |
