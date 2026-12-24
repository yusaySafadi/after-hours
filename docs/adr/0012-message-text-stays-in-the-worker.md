---
status: accepted
---

# Message text stays in the worker until one conversation is revealed

ADR 0003 says everything outside the allowlist is dropped at the boundary. Showing a conversation's text (spec stories 48 to 50) needs the words of text messages, so we narrow that rule instead of breaking it quietly. The allowlist for the shared model is unchanged: a message there is still only `{ at, type }`. The words of text messages are kept in a separate list, parallel to the model, that lives only in the Web Worker and in no other part of the app.

The words reach the main thread only when the person switches on "Show text" for the one conversation they have open. That one conversation's text is masked in the worker first (phone numbers, email addresses, links and @handles become "[hidden number]" and so on) and cut to 280 characters per message, counted as characters a reader sees. Masking comes before cutting so a cut can never leave half a number showing. The text is never part of the analysis, the conversation detail, a URL, a log line or anything stored.

Switching "Show text" off, opening another conversation, closing the conversation, or "Clear and close" drops the text from the main thread. "Clear and close" also ends the worker, which frees the words held there. A reply that arrives after the person has moved on is ignored.

## Consequences

The worker now holds the words of every text message for as long as an export is open, where before it held none. This is the same lifetime as the rest of the export (ADR 0004) and the same tab, and nothing leaves the browser (ADR 0001). Masking is a best-effort pattern match, not a guarantee that no contact detail ever shows; for example a number written out in words is not caught.
