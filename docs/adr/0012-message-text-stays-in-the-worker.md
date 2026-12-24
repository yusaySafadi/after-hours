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

## Amendment: what masking also catches now

A review found inputs that slipped through. Each word is now put through Unicode NFKC before it is judged (fullwidth at signs and dots, circled and superscript digits become plain ones), and the rules below were added. The original output text is replaced as before, so nothing of the normalised form is shown.

| A word or run of words that | Becomes |
| --- | --- |
| uses a written-out dot or at sign inside one word: `[.]`, `(.)`, `[dot]`, `(dot)`, `[at]`, `(at)`, or the ideographic full stop (U+3002) | judged as if it were a real dot or at sign, so `google[.]com` is a link and `foo(at)gmail(dot)com` an email |
| has `[at]` or `(at)` between two words, or `[dot]` or `(dot)` between two words, even with spaces (`foo [at] gmail [dot] com`) | one `[hidden email]` (with an at) or `[hidden link]` (dot only) covering all the words |
| has a bare `at` then a word, `dot` and a common ending (`foo at gmail dot com`), or a bare `dot` before a common ending (`example dot com`) | the same, and only in that shape. The endings are com, net, org, io, co, uk, de, me, app, dev, info, biz, fr, nl, us, ca, au, xyz. An ordinary "at" is never masked |
| contains `localhost`, or `http:`, `https:`, `ftp:`, `ws:` and their secure forms with any slashes (including backslashes), or is such a scheme alone followed by one more word (`https:/ /x`) | `[hidden link]` |
| is a platform name and a colon (insta, instagram, ig, snap, snapchat, tiktok, telegram, tg, wa, whatsapp, x, twitter), followed by a word or joined to it | the handle becomes `[hidden handle]` and the platform name stays |
| sits in a run of digits and separators, where the separators now also include `,` `;` and the dashes (en dash, em dash, minus) | one `[hidden number]` when the run has 7 or more digits |
| has one short word of 1 to 5 letters between two digit groups of 3 or more digits, in a run that starts with 0, + or an open bracket (`0151 two 2345678`) | the whole run, with that word, as one `[hidden number]` |

A handle after a platform name is masked even when it is spelled "at" or "dot", and brackets around a joined `insta:name` do not hide it. A number after a platform name is masked as a number. A full stop after the ending (`example dot com.`) is ignored when matching. When a long message is cut, a bridged number is dropped as a whole, so no phone prefix is left in the preview.

The phone-start condition on the short word is on purpose. Joining digits across any word would mask "between 2019 and 2023". A number that starts with another digit and is broken by a word is still shown in part.

More false positives we accept: a list of short numbers with commas or semicolons that adds up to 7 digits ("1, 2, 3, 4, 5, 6, 7"), "that dot com" as ordinary prose, a platform name with a colon before any word ("x: marks the spot"), and a word that contains "http:" or "localhost".

Message length is also bounded now. A message of more than 20,000 UTF-16 units is read only for its first 20,000 units, masked from the first 1,120 characters of those as before, and its length is the number of code points rather than characters a reader sees, which can read slightly high when the text has many combining marks. Messages up to 20,000 units are counted as before.
