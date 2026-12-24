---
status: accepted
---

# zip.js reads the encrypted export zip

After Hours opens the server zip with `@zip.js/zip.js` (2.28.1, pinned), using its native build (`@zip.js/zip.js/lib/zip-core-native.js`) with `configure({ useWebWorkers: false })`. It is the only candidate that can decrypt WinZip AES in the browser. JSZip refuses encrypted entries outright ("Encrypted zip are not supported" in its source, 3.10.2) and fflate (0.8.4) has no password or AES support at all. Both are smaller (fflate 3.1 kB, JSZip 30.5 kB gzipped) but cannot do the one job we need. We also rejected zip.js's default build: it ships WebAssembly and spawns blob workers, and the build CSP (ADR 0007) blocks both, so it only works by silently falling back and logging errors.

We checked it in Chromium on a made-up AES-256 zip: a 25.0 MB `chat_report.json` (the seeded demo export repeated 286 times), a small location report and three 6 MB entries of random bytes standing in for media. The zip is 20.8 MB. The page was served with the exact build CSP as a meta tag. Reading `chat_report.json` by name, decrypting, inflating and parsing it took about 130 ms. We logged every byte range zip.js asked the file for: after listing the entries it read 2.8 MB in 13 reads, all inside the chat entry, and none touched the 18 MB of media. A wrong password throws an `Error` with the message "Invalid password" when the entry is read; listing the entries needs no password.

Memory was sampled in the page with `performance.memory.usedJSHeapSize` (Chromium started with `--enable-precise-memory-info`), at fixed points. Starting heap was 1.6 MB. Parsing the 25 MB JSON from a plain fetch peaked at 54.6 MB (text held plus parsed objects). Through the zip the same steps peaked at 76 to 81 MB, about 25 MB more, because zip.js collects the decoded text in pieces before joining them. Everything was freed on the next garbage collection (heap back to 1.7 MB). The 20 MB zip itself sits outside the JS heap as a `File` or `Blob` and is read in slices. This is one run per variant on one machine, so treat it as a rough size, not a benchmark.

## Consequences

Bundle size of what we import (ZipReader, TextWriter, configure, minified with esbuild): 140.9 kB, 51.8 kB gzipped. The built app today is 71.97 kB gzipped for the main script plus about 2.6 kB for the import worker. With zip.js that is about 126 kB. **The initial JavaScript budget is 150 kB gzipped** for the main script plus the import worker together, which leaves about 24 kB of headroom. This replaces the 200 kB placeholder in the spec. Load zip.js only inside the import worker so it stays out of the main script. A bigger library or a change to this setup needs a new ADR.

Ticket #8 must use the CSP-safe setup: import from `@zip.js/zip.js/lib/zip-core-native.js` (not the package root, which is the WebAssembly build), call `configure({ useWebWorkers: false })` once (After Hours already imports in a worker; with the default it tries to start a second worker at an address we do not serve), and pass the `File` through a small `Reader` subclass or `BlobReader` so the zip is read in slices. Read only the allowlisted JSON entries by name and never call `getData` on media. Treat both "Invalid password" and an authentication-code error as the wrong-password message: the password check value is only 16 bits, so about 1 in 65,536 wrong passwords gets past it and fails later on the entry. The native build uses the browser's `DecompressionStream` when there is one and otherwise falls back to the JavaScript inflate it ships with, so no browser is excluded for lacking it; the fallback is slower, and the measurements above used the native path. Without a nonce or `unsafe-eval` nothing in the CSP needs loosening.

## Amendment: size limits

Reading the zip had no bounds. It now has two, both checked before any report is decompressed, and both refuse with a plain-English message that names the limit and never repeats anything from the file:

- At most 10,000 entries are scanned (the central directory is read one entry at a time and stops there). A real export holds a few thousand files, mostly media.
- A report whose declared uncompressed size is over 500 MB is refused before `getData`. The same 500 MB limit applies to a report in a chosen folder, using the file's size; an oversized other report is skipped like an unreadable one, an oversized chat report stops the import. The size in a zip header is written by whoever made the zip, so this is a guard against honest mistakes and cheap abuse, not a promise: zip.js itself rejects an entry whose real size differs from the declared one, but only after it has been inflated.

The worker start was also changed (ADR 0007, amendment). The CSP now lists `worker-src 'self' blob:`.
