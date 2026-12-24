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

- A link is masked whole, including any port, path, query and fragment. Without a scheme, any dotted name that ends in two to twenty-four letters counts, so unusual endings are caught and no list of endings has to be kept up to date. Trailing punctuation is left out, so a sentence that ends in a link keeps its full stop.
- The cost is false positives: two words run together around a full stop with no space ("ok.next") are read as a link and hidden. A full stop followed by a space, and abbreviations such as "e.g." or "U.S.A", are left alone. We prefer hiding too much to showing a contact detail.
- A handle is masked whole, including single-character handles and dots and dashes inside it ("@first.last", "@a-b_c"). A name written without an at sign is not a handle and is not masked.
- The note under a long message gives the original length and the preview length separately, because masking can make a preview longer than the part of the message it covers.
