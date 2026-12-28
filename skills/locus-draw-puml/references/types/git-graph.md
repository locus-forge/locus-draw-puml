# Git graph

[All examples](../index.md) · [Full source](../../assets/types/git-graph/plantuml.puml) · [Native PNG](../../assets/types/git-graph/plantuml.png)

## When to use it

Draw the commit graph from parent to child. Give the merge one incoming edge from
each parent and a distinct dashed link for the origin of a cherry-picked patch.

## Minimal source

```plantuml
@startdot
digraph history {
  A -> B -> M;
  A -> F -> M;
}
@enddot
```

## Limits

A cherry-pick creates a new commit. Its provenance link contributes no additional
parent to the ancestry.

## Related types

A task tree handles decomposition. A merge commit has multiple parents. [Read the
related syntax](task-tree.md).

## Full example

![Git graph example](../../assets/types/git-graph/plantuml.png)

Line numbers refer to the [complete source](../../assets/types/git-graph/plantuml.puml).

| Lines | What they do |
| --- | --- |
| 1 | Open the Graphviz DOT source. |
| 2–4 | Use a left-to-right commit graph with compact labeled nodes. |
| 5–6 | Record the common root, diverging feature, and both parents of the merge. |
| 7–8 | Create a maintenance branch commit and distinguish patch provenance from parentage. |
| 9–11 | Align commits at the branch point and close the graph. |
| 12 | Close the source. |
