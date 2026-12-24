# Performance on large exports

The goal (spec story 16): a very large export opens without freezing the page. No main-thread task over 50 ms while it opens, and the first Explorer view in under 2 seconds.

## What was slow

The worker analysis was never the problem. The cost was on the main thread: when the result arrived, React built a table row for every conversation in one go (and, for an opened conversation, a list item for every message), then the browser laid the whole table out. That was one task of about 150 ms on 4,500 conversations and about 430 ms on 15,000.

## What was done

- Long lists are drawn in chunks. `src/progressive.ts` renders the first 150 conversation rows (200 message items in a conversation), then adds the next chunk each animation frame until the whole list is in the page. Every chunk is a few milliseconds.
- Rows are memoised and one click handler sits on the table, so choosing a conversation does not redraw thousands of rows.
- The start page stays in place while an export is read, with a status line under the buttons, instead of being replaced by a "Counting your nights" page.

## Screen readers and find in page

Nothing is left out: the list always ends up with every row in the page, in table order, with the sticky header and `aria-sort` unchanged. While rows are still being added the table carries `aria-rowcount` for the full list and each row has `aria-rowindex`, so a screen reader announces the true size from the start. Tab order and find in page see all rows once the list is complete, which takes about a second on 9,000 conversations. Sorting or choosing an hour starts the list again from the top, the same way.

## Measuring

`node scripts/perf-large.mjs [dist] [scale] [runs]` generates a seeded made-up export (`demoExport(seed, scale)`, 150 conversations per scale step), runs it through a built site in Chromium and prints median timings. The Playwright test `e2e/large.spec.ts` opens a 100 times export (15,000 conversations) and checks the property the fix guarantees, which does not depend on how fast the machine is: the rows reach the page in many small steps (no frame adds more than 300 rows, where the old code added all 15,000 at once), they all arrive, and `aria-rowcount` is the full count. A wall-clock check stays only as a backstop at 400 ms for the first view, because the old code took about 430 ms here and slower machines take longer. The same step check covers choosing an hour and then showing every conversation again.

Made-up export, 60 times the demo (9,000 conversations), medians of 5 runs on a laptop:

| | Before | After |
| --- | --- | --- |
| Import to the first Explorer view | 789 ms | about 600 to 1,000 ms |
| Longest main-thread task | 255 ms | none over 50 ms |
| Every row in the page | right away, in one task | about 2 s, in chunks |

Changing the time zone keeps the rows and updates them in place. Sorting or choosing an hour starts the list again from one chunk.
