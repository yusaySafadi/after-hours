---
status: accepted
---

# Message text stays in the worker until one conversation is revealed

ADR 0003 says everything outside the allowlist is dropped at the boundary. Showing a conversation's text (spec stories 48 to 50) needs the words of text messages, so we narrow that rule instead of breaking it quietly. The allowlist for the shared model is unchanged: a message there is still only `{ at, type }`. The words of text messages are kept in a separate list, parallel to the model, that lives only in the Web Worker and in no other part of the app.

The words reach the main thread only when the person switches on "Show text" for the one conversation they have open. That one conversation's text is masked in the worker first (phone numbers, email addresses, links and @handles become "[hidden number]" and so on) and cut to 280 characters per message, counted as characters a reader sees. Masking comes before cutting so a cut can never leave half a number showing. The text is never part of the analysis, the conversation detail, a URL, a log line or anything stored.

Switching "Show text" off, opening another conversation, closing the conversation, or "Clear and close" drops the text from the main thread. "Clear and close" also ends the worker, which frees the words held there. A reply that arrives after the person has moved on is ignored.

## Consequences

The worker now holds the words of every text message for as long as an export is open, where before it held none. This is the same lifetime as the rest of the export (ADR 0004) and the same tab, and nothing leaves the browser (ADR 0001). Masking is a best-effort pattern match, not a guarantee that no contact detail ever shows; for example a number written out in words is not caught.

## Which text is kept

Only the `text` of messages whose type is Text is kept. Albums, photos, locations, other and unknown types store nothing, even if their body has a text field, so those bodies stay outside this exception.

## What masking catches, and what it risks

Masking works on whole words. The text is cut at spaces, and each word is judged together with any brackets, quotes and punctuation stuck to it. A word that matches is replaced entirely, so no piece of an email, link or handle can be left beside a placeholder. Earlier versions rewrote text with a chain of patterns, which left pieces behind (a token after an email inside a link, a suffix after a dotted handle) and could take a long time on odd input.

| A word that | Becomes |
| --- | --- |
| has an at sign and a letter or digit, and looks like `name@host` | `[hidden email]` |
| has an at sign and a letter or digit, otherwise (`@x`, `@first.last`) | `[hidden handle]` |
| contains `://` or `www.`, or a dot between two letters or between a digit and a letter | `[hidden link]` |
| has 7 or more digits in any script (fullwidth, Arabic-Indic and so on) | `[hidden number]` |
| sits in a run of words made only of digits and separators (`( ) . - / _ · +`) with 7 or more digits together (`0151 234 5678`) | one `[hidden number]` |

A lone at sign is left alone. The checks are done in that order. The text is cut to four times the display limit before masking, and a word or digits cut in half by that bound are left out, so the work stays small and a cut cannot show the start of a number.

Left alone on purpose: a word whose only dot is a trailing full stop, and dotted single letters such as "e.g.", "i.e.", "a.m.", "p.m." and "U.S.A".

False positives we accept, because showing a contact detail is worse than hiding an ordinary word: two sentences run together with no space ("ok.next"), a date written with digits ("2024-01-10"), a version like "v2.0" is not caught but "node.js" is, a word followed by a dot and a number ("page.2").

Masking is best effort. A number written out in words ("zero one five one") or spelled with gaps and letters between the digits is not caught.
- The note under a long message gives the original length and the preview length separately, because masking can make a preview longer than the part of the message it covers.
