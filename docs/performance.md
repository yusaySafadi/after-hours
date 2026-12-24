# Performance on large exports

The goal (spec story 16): a very large export opens without freezing the page. No main-thread task over 50 ms while it opens, and the first Explorer view in under 2 seconds.

## What was slow

The worker analysis was never the problem. The cost was on the main thread: when the result arrived, React built a table row for every conversation in one go (and, for an opened conversation, a list item for every message), then the browser laid the whole table out. That was one task of about 150 ms on 4,500 conversations and about 430 ms on 15,000.

## What was done

- Long lists are drawn in chunks. `src/progressive.ts` renders the first 150 conversation rows (200 message items in a conversation), then adds the next chunk each animation frame until the whole list is in the page. Every chunk is a few milliseconds.
- Rows are memoised and one click handler sits on the table, so choosing a conversation does not redraw thousands of rows.
- The start page stays in place while an export is read, with a status line under the buttons, instead of being replaced by a "Counting your nights" page.

## Screen readers and find in page

Nothing is left out: the list always ends up with every row in the page, in table order, with the sticky header and `aria-sort` unchanged. While rows are still being added the table carries `aria-rowcount` for the full list and each row has `aria-rowindex`, so a screen reader announces the true size from the start. Tab order and find in page see all rows once the list is complete, which takes about a second on 9,000 conversations. Sorting or changing the time zone starts the list again from the top, the same way.

## Measuring

`node scripts/perf-large.mjs [dist] [scale] [runs]` generates a seeded made-up export (`demoExport(seed, scale)`, 150 conversations per scale step), runs it through a built site in Chromium and prints median timings. The Playwright test `e2e/large.spec.ts` opens a 30 times export (4,500 conversations) and fails if any main-thread task goes over 100 ms. The limit is twice the goal because a CI machine is slower than a laptop and only tasks over 50 ms are reported at all. Before the change this scenario was one task of about 150 ms here, and the fixed build reports none.

Made-up export, 60 times the demo (9,000 conversations), medians of 5 runs on a laptop:

| | Before | After |
| --- | --- | --- |
| Import to the first Explorer view | 789 ms | about 600 to 1,000 ms |
| Longest main-thread task | 255 ms | 57 to 66 ms |
| Every row in the page | right away, in one task | about 2 s, in chunks |

The 57 to 66 ms task left at this size is changing the time zone, when React drops 9,000 old rows at once. It is outside the import, and at 30 times (4,500 conversations) it is about half that.
