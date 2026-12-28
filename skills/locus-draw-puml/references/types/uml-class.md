# UML class

[All examples](../index.md) · [Full source](../../assets/types/uml-class/plantuml.puml) · [Native PNG](../../assets/types/uml-class/plantuml.png)

## When to use it

Use separate compartments for attributes and operations. Read each relationship from
its line, endpoint symbol and multiplicity. Keep interfaces explicit and give each
class one stable name.

## Minimal source

```plantuml
@startuml
skinparam classAttributeIconSize 0
skinparam nodesep 110
hide empty members
hide circle

class Order {
  - id: String
  + total(): Money
}
class ExpressOrder
class LineItem

Order <|-- ExpressOrder
Order "1\n" *-right- "1..*" LineItem
@enduml
```

## Limits

Inspect the diamond, triangle and arrow ends after changing spacing. Place each
multiplicity next to the class whose instances it counts.

## Related types

Use an [entity relationship diagram](entity-relationship.md) for data keys and
cardinality. Use a [sequence diagram](sequence.md) for calls and returns ordered in
time.

## Full example

![UML class example](../../assets/types/uml-class/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/uml-class/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–6 | Open the diagram, keep visibility signs as text, set horizontal and vertical spacing, and hide empty compartments and classifier icons. |
| 8–11 | Give Order a private identifier and a public total operation. PlantUML puts the operation in a separate compartment. |
| 12–15 | Give ExpressOrder a protected surcharge and a public quote operation. |
| 16–19 | Give LineItem a private quantity and a public subtotal operation. |
| 20–22 | Declare Billable as an interface with a public total operation. The explicit stereotype keeps the interface recognizable when the icon is hidden. |
| 23–25 | Declare Catalog, Product and TaxService as name-only classes. |
| 27 | Put the solid inheritance link's hollow triangle at the superclass Order. |
| 28 | Use a dashed realization link with the hollow triangle at Billable. Order implements Billable. |
| 29 | Put the filled composition diamond at Order. Each LineItem belongs to one Order, and each Order contains one or more LineItems. The trailing `\n` lifts the `1` label above the diamond. |
| 30 | Draw a solid directed association to Product. A LineItem refers to one Product, and a Product can appear in zero or more LineItems. The trailing `\n` clears the arrowhead. |
| 31 | Put the hollow aggregation diamond at Catalog. Products can exist independently of the catalog. |
| 32–33 | Draw the dashed dependency from Order to TaxService and close the diagram. |
