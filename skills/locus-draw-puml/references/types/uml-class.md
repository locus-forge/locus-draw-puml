# UML class

[All examples](../index.md) · [Full source](../../assets/types/uml-class/plantuml.puml) · [Native PNG](../../assets/types/uml-class/plantuml.png)

## When to use it

Describe the types in the Order Pricing component. Separate attributes
from operations. Read each link from its line, end symbols and
multiplicities. Order owns its line items. Products can outlive a catalog.

## Minimal source

```plantuml
@startuml
title UML classes · Order Pricing component
skinparam classAttributeIconSize 0
skinparam nodesep 95
hide empty members
hide circle
class Order {
  - id: String
  + total(): Money
}
class LineItem
Order "1\n" *-right- "1..*" LineItem : owns
legend
Box = class  ·  + public  ·  - private
Filled diamond = owner  ·  1..* = one or more
endlegend
@enduml
```

## Limits

Preserve type identifiers and check operations against the code.
Keep each multiplicity near the end it counts. Inspect diamonds, triangles
and arrow tips after changing spacing. A UML class diagram can serve as
C4 Code when it explains how one named component is implemented.

## Related types

Open [C4 Code](c4-code.md) for a focused implementation view or
[entity relationship](entity-relationship.md) for data keys and cardinality.
Choose a [sequence](sequence.md) for runtime order.
[Review the symbols](../architecture.md) at reading size.

## Full example

![ExpressOrder extends Order, which implements Billable, owns one or more line items and depends on TaxService. Line items reference products listed by Catalog.](../../assets/types/uml-class/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/uml-class/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–7 | Name the owning component. Keep visibility marks as text, set spacing and hide unused compartments and icons. |
| 9–12 | Give Order a private identifier and a public total operation. |
| 13–16 | Give ExpressOrder a protected surcharge and a public quote operation. |
| 17–20 | Give LineItem a private quantity and a public subtotal operation. |
| 21–23 | Mark Billable as an interface and declare its total operation. |
| 24–26 | Declare the remaining classes by name. |
| 28–29 | Point the solid inheritance triangle to Order and the dashed realization triangle to Billable. |
| 30 | Keep the filled composition diamond at Order. Each item belongs to one order, and an order has one or more items. The trailing `\n` lifts the count above the diamond. |
| 31 | A line item refers to one product. A product can appear in zero or more line items. |
| 32 | The hollow diamond at Catalog identifies a collection of independently existing products. |
| 33 | The dashed dependency points from Order to TaxService. |
| 35–41 | Explain the class boxes, visibility, endpoints, line styles and counts. |
| 42 | Close the diagram. |
