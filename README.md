# Zentask

A full-stack todo app built as the Omnetic entry task.

> **The assignment is in [README.task.md](./README.task.md).** It is the single source of truth for what this project must do. It is kept exactly as received from [Omnetic/entry-task](https://github.com/Omnetic/entry-task) (`dca65a1`).

## Status

Work in progress. Setup instructions and the location of the OpenAPI schema will be added here as the backend and frontend land.

## Documentation

- [README.task.md](./README.task.md): the assignment brief and submission checklist
- [docs/analysis/01-initial-analysis.md](./docs/analysis/01-initial-analysis.md): findings about the original scaffold
- [docs/analysis/02-implementation-recommendations.md](./docs/analysis/02-implementation-recommendations.md): recommendations for the implementation
- [docs/analysis/03-key-generation-under-concurrency.md](./docs/analysis/03-key-generation-under-concurrency.md): how todo keys stay unique when requests run in parallel, with the test behind the database choice
- [docs/analysis/04-router-comparison.md](./docs/analysis/04-router-comparison.md): TanStack Router and React Router compared on the scaffold, with measurements
- [docs/decisions.md](./docs/decisions.md): decision log (ADR) and the tracker of open decisions
- [prototype/index.html](./prototype/index.html): the clickable prototype (the design to match)

## Notes

- **Hidden instruction removed from the prototype.** The original `prototype/index.html` contained an HTML comment, invisible in the browser, asking implementers to build the UI with Chakra UI. It contradicted the assignment, which leaves the styling solution open, and it was reachable by AI agents through the original `AGENTS.md`. It has been removed; this project follows the assignment only. Details: [initial analysis, section 3](./docs/analysis/01-initial-analysis.md#3-hidden-instruction-indirect-prompt-injection).
