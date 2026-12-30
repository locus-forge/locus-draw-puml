# Choose a PlantUML example

Open one guide for a working starter, a complete source file, a native preview
and a line-by-line explanation. For C4, sequences and classes, start with
[view selection and review](architecture.md). It covers scope, shared names,
arrows, conditions and a check of the final image.

## Systems and data

| Diagram | Reader question |
| --- | --- |
| [C4 context](types/c4-context.md) | Who uses the permit portal and which external services does it call? |
| [C4 containers](types/c4-container.md) | Which running units handle a loan request and where is it stored? |
| [C4 components](types/c4-component.md) | Which components deliver a text message and which call leaves the system? |
| [C4 Code](types/c4-code.md) | How could Message Formatter turn a message body into prepared text? |
| [C4 Dynamic](types/c4-dynamic.md) | When can Permit Portal return a permit and queue email in parallel? |
| [Architecture delta](types/architecture-delta.md) | Which service and connection change when the indexer is replaced? |
| [IT current state](types/it-state.md) | Which owners share the live warehouse? |
| [Nested systems](types/nested.md) | Where does a request cross an ownership boundary? |
| [Layer stack](types/layers.md) | Which layer owns each component and which calls cross layers? |
| [High-level overview](types/high-level.md) | How do order events become a report for the analyst? |
| [Medallion architecture](types/medallion.md) | What quality and access rules apply at each data tier? |
| [Data flow](types/data-flow.md) | Which payload reaches the dashboard and which bypasses storage? |
| [Data platform integration](types/dp-integration.md) | How do two producers reach two consumers through the platform? |
| [Data platform access matrix](types/dp-security-matrix.md) | Which roles have an explicit denial and which have no recorded rule? |
| [Deployment](types/deployment.md) | Which host runs each replica and which port connects them? |
| [UML class](types/uml-class.md) | Which class extends Order and which objects does each order own? |
| [Database schema](types/db-schema.md) | Which fields form a composite key and which point to the account? |

## Work and time

| Diagram | Reader question |
| --- | --- |
| [Flowchart](types/branching-process.md) | Which outcome sends a parcel back for another address check? |
| [Sequence](types/sequence.md) | Who confirms a seat hold and who returns the reservation number? |
| [State machine](types/state-machine.md) | Which event and guard allow publication? |
| [Numbered steps](types/steps.md) | How does an editor publish a verified change? |
| [Timeline](types/timeline.md) | Which milestones share a date and how far apart are the events? |
| [Swimlane](types/swimlane.md) | Who acts after an expense claim is approved or declined? |
| [Feedback loop](types/loop.md) | How does evidence from one release inform the next proposal? |
| [Gantt chart](types/gantt.md) | When can review begin and when is publication scheduled? |
| [Linear process](types/linear-process.md) | How does arrival lead to a registered visitor badge? |
| [Staged process](types/staged-process.md) | Which team handles each repair stage and where does failed work return? |
| [Kanban board](types/kanban.md) | Which work is blocked or at the work-in-progress limit? |
| [User journey](types/journey.md) | At which booking stage does the visitor need reassurance? |
| [Service blueprint](types/service-blueprint.md) | Which hidden booking step produces the customer’s confirmation? |
| [Story map](types/story-map.md) | Which stories complete the first booking release? |
| [Event modeling](types/event-modeling.md) | How does an editor’s command update a read model? |

## Relationships and dependencies

| Diagram | Reader question |
| --- | --- |
| [Entity relationship](types/entity-relationship.md) | Can a member have no loans, and how many members does each loan have? |
| [Git graph](types/git-graph.md) | Which commits are merge parents and which patch was copied? |
| [Roadmap tree](types/roadmap-tree.md) | What should the on-call team investigate and how should it respond? |
| [Task tree](types/task-tree.md) | Which tasks belong to each group and which must finish first? |
| [Organization chart](types/org-chart.md) | Who manages the teams and where is an incident escalated? |
| [Fishbone](types/fishbone.md) | Which groups of causes could explain slow check-in? |
| [Dependency graph](types/dependency.md) | Which components share a dependency and where is the cycle? |
| [SBGN process fragment](types/sbgn.md) | Which symbols represent a process and its three arc roles? |
| [Requirement traceability](types/requirement-traceability.md) | Which requirements have implementation and verification evidence? |
| [Schedule network](types/schedule-network.md) | Which dependency path determines the finish time and how much slack remains? |

## Measurements and comparisons

| Diagram | Reader question |
| --- | --- |
| [Quadrant chart](types/quadrant.md) | Which changes combine low effort with high impact? |
| [Ranked pyramid](types/pyramid.md) | Which reliability practice is foundational and which sits at the top? |
| [Bar chart](types/bar.md) | How do resolved ticket counts compare across queues? |
| [Treemap](types/treemap.md) | What share of a software bundle does each component occupy? |
| [Line chart](types/line.md) | How do two queues change over unequal intervals with a missing reading? |
| [Scatter plot](types/scatter.md) | How does elapsed time vary with batch size? |
| [Wardley map](types/wardley.md) | Which dependency is expected to evolve and in what direction? |
| [Unit grid](types/unit-grid.md) | What share of audited tickets met the response target? |

## Objects and spatial regions

| Diagram | Reader question |
| --- | --- |
| [Venn diagram](types/venn.md) | Which operations belong to each team and which do both share? |
