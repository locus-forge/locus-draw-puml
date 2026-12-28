# Data platform access matrix

[All examples](../index.md) · [Full source](../../assets/types/dp-security-matrix/plantuml.puml) · [Native PNG](../../assets/types/dp-security-matrix/plantuml.png)

## When to use it

Use one Salt row per role and one column per protected component. Keep ALLOW, DENY
and missing policy entries distinct in text as well as color.

## Minimal source

```plantuml
@startsalt
{#
Role | Ledger | Dashboard
Analyst | DENY | ALLOW
Auditor | ALLOW | No rule
}
@endsalt
```

## Limits

A missing rule means the policy has no recorded entry. Effective access also depends
on how the consuming system treats missing rules.

## Related types

Use a C4 component diagram to describe the services listed on the permission axis.
[Read the related syntax](c4-component.md).

## Full example

![Data platform access matrix example](../../assets/types/dp-security-matrix/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/dp-security-matrix/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Salt source. |
| 2–3 | Use labeled rows and columns to preserve both dimensions of each policy decision. |
| 4 | Put component names across the top. |
| 5–6 | Use explicit text for allow, deny and missing rules so color is redundant. |
| 7 | Close the access table. |
| 8 | Close the source. |
