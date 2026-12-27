# Database schema

[All examples](../index.md) · [Full source](../../assets/types/db-schema/plantuml.puml) · [Native PNG](../../assets/types/db-schema/plantuml.png)

## When to use it

Use concrete database types for all columns. Mark each part of a composite key. Give
both ends of a foreign key compatible types, and list relevant indexes below the
columns.

## Minimal source

```plantuml
@startuml
entity Account {
  * id : int <<PK>>
}
entity Purchase {
  * account_id : int <<PK,FK>>
  * item_no : int <<PK>>
}
Account ||--o{ Purchase
@enduml
```

## Limits

The diagram states key and index definitions for readers. Check constraints against
the schema or migration that enforces them.

## Related types

Use ER for logical entities and cardinality. The physical schema adds concrete
columns and indexes. [Read the related syntax](entity-relationship.md).

## Full example

![Database schema example](../../assets/types/db-schema/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/db-schema/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the UML source. |
| 2–3 | Keep the parent table on the left. |
| 4–8 | Account exposes a primary key and a uniqueness constraint. |
| 9–15 | The two marked columns form one composite primary key. The account key is also a foreign key. |
| 16 | A purchase belongs to one account. State the exact join columns. |
| 17 | Close the source. |
