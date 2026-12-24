# Persian ZIP Name Audit

A read-only, browser-local filename audit for ZIPs passed between Windows and Linux. It compares UTF-8 and Windows-1256 interpretations **before** extraction, preserves central-directory name bytes, and flags possible filename collisions. It does not repair or extract files.

## Try it

Open [demo/index.html](demo/index.html) locally in a modern Chrome/Chromium browser (download the file first from GitHub), or run:

```sh
npm ci
npm run dev
```

Choose a local ZIP (ordinary ZIP only, max 16 MiB) or select **Load 10-entry sample**. Change the candidate encoding for unflagged entries. Each card displays both decodings, the selected candidate, the zip.js-reported name, and original raw hex. UTF-8-flagged entries always use strict UTF-8 for their candidate; invalid UTF-8 is never silently replaced. The sample contains a flagged UTF-8 Persian name and an unflagged Windows-1256 spelling, an unflagged UTF-8 Persian name, case and normalization collision examples, and a suspicious path.

## What the sample demonstrates

- The Windows-1256 bytes `d3 e1 c7 e3 2e 74 78 74` decode to `سلام.txt` but are not valid UTF-8.
- The UTF-8 and legacy entries may resolve to the same candidate name when Windows-1256 is selected.
- `README.txt` / `readme.txt` and NFC/NFD spellings of café can collide under different filesystem rules.
- With UTF-8 selected, invalid unflagged legacy entries have no candidate rather than a replacement-character filename.

## Safety and scope

No archive upload, extraction, payload reads, or name rewriting. The app inspects only the central directory using zip.js and browser TextDecoder. ZIP64, multi-volume and nonordinary ZIP layouts are not supported. Preflight limits archive size to 16 MiB, directory size to 4 MiB, entries to 2,000, filename length to 4,096 bytes. The browser does not guarantee encoding detection or validate local headers, file contents, CRC, signatures, or extraction safety. The collision heuristic normalizes Unicode to NFC, folds case via lowercasing and maps backslashes to slashes; this is **not** a comprehensive Windows or Linux filesystem model. Flagged and parser-reported names may differ, for example when a Unicode Path extra field exists. The original archive is untouched.

Synthetic fixture only; real-world demand and actual Windows/Linux ZIP producer compatibility are not established. No customer data used.

## Reproduce the checks

Node 24.24.0, zip.js 2.28.1, React 19.3.1, Playwright 1.66.1.

```sh
npm ci
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:browser
```

Build emits `dist/` and an inline, offline `demo/index.html`. The Node tests cover both encodings, flag precedence, exact raw bytes, collisions, malformed archives, path warning, empty archive, and limits. Browser checks exercise the actual file:// demo offline at 1440, 390, and 320 px, verify the sample's candidate names/collision changes, raw bytes, bad-file handling, and no document overflow/network attempts/page errors.

## References

- [zip.js discussion #542: filename encoding and missing flags](https://github.com/gildas-lormeau/zip.js/discussions/542)
- [ZIP APPNOTE](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)
- [TextDecoder API](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder)

Implementation, tests and documentation developed with AI assistance.

### Verified on 24 December 2026

9/9 Node tests passed; the TypeScript/Vite build succeeded. The three offline browser scenarios passed in Linux Chromium 158.0.8127.0 (Playwright 1.66.1, alternate locally available Chromium executable), with zero document overflow, external network requests or page errors. Set `CHROMIUM_EXECUTABLE_PATH` to an existing compatible Chromium binary if the Playwright download is unavailable. Actual Windows/Safari and live customer archives were not tested.
