# Choose and review a C4 or UML view

Begin with what the reader needs to learn. PlantUML and JavaScript can express the same
model. Changing language must preserve the actors, boundaries, operations and direction.
C4 leaves the drawing style open. The colors, aliases and arrow choices below are Locus defaults.

## Choose one question

| Reader's question | View and scope |
| --- | --- |
| Who interacts directly with this system? | [C4 context](types/c4-context.md) shows one system, people in their roles and neighboring systems. Leave protocols for a closer view. |
| What runs and where does data live? | [C4 containers](types/c4-container.md) opens one system. Show applications and data stores, their technologies and communication protocols. |
| Who does the work inside an application? | [C4 components](types/c4-component.md) opens one container. Show responsibilities, technologies and direct neighbors. Leave neighboring containers closed. |
| How does this component work internally? | [C4 Code](types/c4-code.md) opens one named component. Generate a small view of the important classes, functions or tables on demand where possible. |
| How do the existing parts handle one scenario? | [C4 Dynamic](types/c4-dynamic.md) reuses the static model. Choose numbered interactions on a collaboration diagram or a sequence with lifelines and explicit conditions. |
| Who sends and receives each message? | [Sequence](types/sequence.md) shows calls, replies, events and order. It can stand alone without a C4 model. |
| Which types own, extend or depend on others? | [UML class](types/uml-class.md) shows attributes, operations, relationship ends and counts. A class diagram needs a single component as its scope to serve as C4 Code. |

Use only the views that help. Code and Dynamic are optional. Independent deployment can
suggest a container. Check where the code runs and who owns stored data. A browser application and its server can ship
together. A database schema or a folder owned by the system can be a data store.
A library linked into the server usually belongs inside that server.

## Keep a series consistent

For one diagram, local names suffice. For a series, start from the shared model of
people, systems, containers, components and relationships. Simon Brown recommends
model-based tools for AI-assisted work. Use an existing one when available. Otherwise
record each identity, parent, kind, role and directed relationship once, then map
each view's local aliases to those records. A renderer alone cannot enforce the hierarchy.

- In the permit examples, `portal` in both views maps to the same Permit Portal system.
  `identity` checks details and `mail` delivers permits. The dynamic view must preserve those roles.
- In the worker example, `notifications.worker.formatter` names the Message Formatter
  component in its parent boundaries. The proposed `MessageFormatter` class implements
  part of it. Keep the class and component distinct even if their labels match.
- Keep names, roles, colors and line meanings consistent. State the reading order, name
  what each detail opens and link back to the parent. Follow both directions after a rename.
  The permit, loan, worker and reservation examples illustrate different systems.

## Check the facts before accepting a diagram

Trace a consequential interaction in the implementation, an interface contract or an
observed trace. Compare both ends, the operation, data, condition and outcome with the
diagram and its nearest related view. State which source supports it. Mark proposals,
missing technology and conflicting accounts explicitly. Ask for a deciding fact when needed.

In the reservation example, Inventory returns a hold token to Reservation API. The API
then confirms the hold and returns a reservation number to Client. A direct Inventory
to Client reply would remove the intermediary and change the contract. A token is data,
so it cannot send the confirmation. A failure note on the successful return would also
mislead. Put a failed hold in its own branch with the actual caller and stopping point.

Keep a stable alias such as `reservation_api` when changing a displayed name. Optional
external documentation can refer to the diagram, alias and role. For a message check
sender, receiver, caption and enclosing branch. If repeated calls still match, resolve the
ambiguity with the author. Row numbers and coordinates can change. Reopen the result
and check that the intended object, arrow and caption still lead to the right explanation.

## Review the export on its own

1. **Diagram.** Can a reader find a title, identify the view type, point to its scope
   and read a visible key? Include the key in the image, even when the host has an inspector.
2. **Elements.** Check each name, type, responsibility and applicable technology.
   Expand unfamiliar abbreviations. Explain meaningful colors, shapes, icons, border
   styles and sizes. Keep peers visually comparable. Avoid implying priority by size.
3. **Relationships.** Follow each arrow from its actual source. Label it with intent
   and check that the verb and object agree with the direction. Identify calls, data
   and returns separately. Give applicable protocols and explain abbreviations,
   colors, arrowheads and line styles. Check for missing links, intermediaries and guards.
4. **Reading conditions.** Inspect the standalone PNG or SVG at document width and in
   grayscale. Use text or shape as well as color. Check contrast, clipping, crossings,
   line ends and legibility of guards. Add useful alternative text. Split a crowded
   view and link the pieces. Recheck the export after changing the renderer or font.

## Native and legacy inputs

An ordinary `.puml` file uses PlantUML syntax and, for the static C4 examples, the
bundled standard library. The legacy Locus Map C4 importer reads a limited language
with its own declarations and optional `LM_*` extensions. It does not accept arbitrary
native sequences, classes or styling. Confirm the requested target before editing.
Keep native documentation usable by itself and verify any separate import independently.

## Sources and adaptation

This original Locus guide adapts Simon Brown's [C4 model](https://c4model.com/)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It groups the review
questions, adds PlantUML examples and applies them to source checks and portable exports.
The links are for attribution and further reading. All instructions above work offline.

- [Common diagramming problems](https://c4model.com/introduction#common-diagramming-problems), [AI](https://c4model.com/ai), [review checklist](https://c4model.com/diagrams/checklist) and [notation](https://c4model.com/diagrams/notation).
- [System context](https://c4model.com/diagrams/system-context), [containers](https://c4model.com/diagrams/container), [container definition](https://c4model.com/abstractions/container) and [components](https://c4model.com/diagrams/component).
- [Code](https://c4model.com/diagrams/code) and [Dynamic](https://c4model.com/diagrams/dynamic).
