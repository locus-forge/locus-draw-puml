# C4 containers

[All examples](../index.md) · [Full source](../../assets/types/c4-container/plantuml.puml) · [Native PNG](../../assets/types/c4-container/plantuml.png)

## When to use it

Put independently deployed applications and stores inside a named system boundary.
Put the technology on each unit and the protocol on the relationship. Connect the
units themselves.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Container>
System_Boundary(library, "Library Loans") {
  Container(web, "Reader Web", "React")
  Container(api, "Loan API", "Node.js")
}
Rel(web, api, "Requests a loan", "HTTPS")
@enduml
```

## Limits

Keep in-process components in their own view. Group the applications and
stores that belong to the system inside its boundary. The three units here
read left to right. Keep the database symbol distinct from the applications.

## Related types

Use [system context](c4-context.md) to show actors and dependencies at the system
boundary. Use [C4 component](c4-component.md) to show modules inside one running
unit.

## Full example

![C4 containers example](../../assets/types/c4-container/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-container/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Opens a UML diagram and loads the standard C4 container macros, including the system boundary and database container. |
| 4–6 | Titles the view, prefers left-to-right layout, and uses flat fills without shadows. |
| 7 | Overrides the container fill after loading the C4 library. |
| 8 | Overrides C4's default `#666666` gray relation labels with crisp black text and slate-gray arrows. |
| 10 | Opens the Library Loans system boundary. |
| 11 | Adds Reader Web with its React technology and interface responsibility. |
| 12 | Adds Loan API with its Node.js technology and request-handling responsibility. |
| 13 | Uses `ContainerDb` for the PostgreSQL Loan Store so its durable storage role has a cylinder shape. |
| 14 | Closes the system boundary. The three declarations above are its members. |
| 16 | Sends loan requests from the web unit to the API over HTTPS. |
| 17 | Sends database writes from the API to the store over SQL. |
| 18 | Closes the UML diagram. |
