# Entity relationship

[All examples](../index.md) · [Full source](../../assets/types/entity-relationship/plantuml.puml) · [Native PNG](../../assets/types/entity-relationship/plantuml.png)

## When to use it

Give every entity an identifier. Mark the foreign key that implements the join. Read
the marker at each end as the allowed number of instances at that end.

## Minimal source

```plantuml
@startuml
entity Member
entity Loan
Member ||--o{ Loan : borrows
@enduml
```

## Limits

In this example each loan belongs to exactly one member. A member can have zero or
many loans. Keep logical field names and types consistent throughout.

## Related types

Use a [database schema](db-schema.md) for column types and indexes or [data
flow](data-flow.md) for payloads moving between stores.

## Full example

![Entity relationship example](../../assets/types/entity-relationship/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/entity-relationship/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–5 | Opens and titles the diagram, puts entities left to right and leaves more space for the relation label. |
| 7–11 | Declares Member with one primary key and a required name. The separator divides the key from other fields. |
| 12–17 | Declares Loan with its own primary key, a foreign key to Member and a due date. An asterisk marks each required field. |
| 19–20 | Reads as exactly one Member per Loan and zero or more Loans per Member, then closes the diagram. |
