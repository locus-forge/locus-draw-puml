# Roadmap tree

[All examples](../index.md) · [Full source](../../assets/types/roadmap-tree/plantuml.puml) · [Native PNG](../../assets/types/roadmap-tree/plantuml.png)

## When to use it

Use a two-sided mind map to group skills under one topic. Choose a side for each
broad branch. Move from principles near the root to specific actions at the leaves.

## Minimal source

```plantuml
@startmindmap
* On-call skills
** Response
***_ Mitigation
***_ Recovery
left side
** Investigation
***_ Metrics
***_ Logs
@endmindmap
```

## Limits

Each extra star descends one level. An underscore after the stars hides that frame.
Start a new top-level branch after `left side` to move the whole subtree. Balance leaf
counts to control height.

## Related types

Use a [task tree](task-tree.md) for explicit prerequisites or a
[timeline](timeline.md) for dated milestones.

## Full example

![Roadmap tree example](../../assets/types/roadmap-tree/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/roadmap-tree/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1–3 | Start a mind map and set the typeface and size. |
| 4–15 | Set text and line colors and round the three visible frames. |
| 17–18 | Frame the root and start the right-hand Response branch. |
| 19–22 | Group three tasks under Coordination. |
| 23–28 | Show two ways to reduce load one level deeper than the other mitigation options. |
| 29–40 | Group the remaining work under Updates, Recovery and Follow-up. |
| 42–43 | Switch to the left and frame Investigation at the same depth as Response. |
| 44–55 | Give Triage, Metrics and Logs three tasks each. |
| 56–61 | Nest Query latency and Cache misses under Check dependencies in Traces. |
| 62–66 | Add the Changes group and end the map. |
