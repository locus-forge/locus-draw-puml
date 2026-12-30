# C4 containers

[All examples](../index.md) · [Full source](../../assets/types/c4-container/plantuml.puml) · [Native PNG](../../assets/types/c4-container/plantuml.png)

## When to use it

Open one software system to show its applications and data stores.
Name the responsibility and technology of each container. Label the
action and the protocol between them. The Loan API records loans for
Reader Web in the Loan Store.

## Minimal source

```plantuml
@startuml
!include <C4/C4_Container>
title C4 containers · Library Loans
LAYOUT_LEFT_RIGHT()
UpdateElementStyle("container", $bgColor="#2D6BA2")
UpdateRelStyle("#000000", "#52647A")
System_Boundary(library_loans, "Library Loans") {
  Container(reader_web, "Reader Web", "React", "Collects loan requests")
  Container(loan_api, "Loan API", "Node.js", "Handles loan requests")
}
Rel(reader_web, loan_api, "Requests a loan", "HTTPS")
skinparam LegendFontColor #20384D
skinparam LegendBackgroundColor #F1F5F9
legend
Dashed frame = system  ·  Blue box = application
Arrow = request  ·  HTTPS = secure web requests
API = application programming interface
endlegend
@enduml
```

## Limits

Independent deployment is a useful clue. Applications can ship together,
and an owned database schema can be a container on shared infrastructure.
Show calls between the units themselves. Here the web application has no
direct connection to storage.

## Related types

Use [C4 context](c4-context.md) for the system's neighbors and
[C4 components](c4-component.md) for the internals of one container.
[Check ownership and protocols](../architecture.md) across views.

## Full example

![Reader Web requests a loan from the Loan API over HTTPS. Only the API writes the loan to the PostgreSQL store.](../../assets/types/c4-container/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/c4-container/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–2 | Load the bundled C4 container macros. |
| 4–8 | Name Library Loans, read left to right and apply contrasting fills, labels and arrows. |
| 10–11 | Open the system boundary and identify the React application that collects requests. |
| 12 | Place the Node.js Loan API between the web application and the store. |
| 13–14 | Use `ContainerDb` for the PostgreSQL store and close the system boundary. |
| 16 | Send loan requests from Reader Web to the API over HTTPS. |
| 17 | The API writes the loan using SQL over the PostgreSQL protocol. |
| 19–24 | Override the library's legend colors and explain the boundary, shapes, arrows and abbreviations. |
| 25 | Close the diagram. |
