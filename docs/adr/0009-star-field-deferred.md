---
status: accepted
---

# The star field is deferred behind a usability prototype

ADR 0005 made the star field the Explorer's main view. Before building it, the owner doubted both that it would be useful and that it belonged in the first release, given how much work it is. The first release therefore ships a conventional Explorer instead: a weekday-by-hour heatmap, a messages-per-month timeline, a sortable list of conversations and a conversation detail. The star field becomes a later slice, built only if a throwaway prototype on the demo export shows that people find what they are curious about faster with it than with the list. If it fails that test, it is dropped and nothing else changes.

## Consequences

This supersedes the star-field part of ADR 0005. The rest of 0005 stands: the Explorer is the product, the intro leads into it, and share cards are out of v1.
