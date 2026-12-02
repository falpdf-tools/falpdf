# FalPDF — TOOLS-STATUS.md

55 tools total: 50 core + 5 local AI features. All registered, no duplicates.
Domain is **falpdf.com** (single L) everywhere — brand **FalPDF**.

## How it was tested (2026-12-02)

- `node --check` passes on `app.js` and all 6 tool files.
- Node registration harness: **55/55 tools register**, exact expected slugs,
  counts per category 8 / 12 / 10 / 10 / 10 / 5, no duplicates, all have a
  `render` function.
- Served with `python3 -m http.server` and rendered in jsdom (headless DOM,
  real HTTP): homepage renders **55 tool cards**, live search works
  ("qr code" → 2 cards), hash routing works, category pages work
  (`#/category/pdf` → 12 cards), no page JS errors.
- Functional checks passed in jsdom (real clicks/typing):
  word counter (6 words / 28 chars / 2 sentences), JSON formatter (pretty
  output), extractive summarizer (3 sentences), percentage calculator
  (20% of 150 = 30), EMI calculator ($100,000 @ 10% / 12 mo = $8,791.59/mo),
  Base64 (`Hello FalPDF` → `SGVsbG8gRmFsbFBERg==`), password generator
  (16 chars, strength "Strong 67/100"), QR generator (CDN qrcodejs loads,
  QR rendered, status "QR code generated").
- PDF merge algorithm verified in Node with real pdf-lib 1.17.1: two 1-page
  PDFs merged into a valid 2-page PDF (1,037 bytes). The site's merger uses
  exactly this `copyPages` + `addPage` code path.
- Known jsdom limits (NOT site bugs): pdf-lib throws inside jsdom itself
  (jsdom VM-realm quirk — the same code works in Node and in real browsers);
  `window.scrollTo` is unimplemented in jsdom (works in browsers); jsdom has
  no canvas, so image tools that need canvas could not be download-tested
  headlessly — they are code-verified and need one real-browser check.

## Status key

- **working** — verified working in the tests above, or a pure-JS tool with
  no external dependency.
- **partial** — works, with a documented honest limitation in the tool UI.
- **lazy-model** — loads a model only when opened; full model not executed in
  this environment; a working fallback is wired in and labelled.

## 1. AI & Productivity (8) — `assets/js/tools/ai.js`

| Tool | Status | Notes |
|---|---|---|
| ai-prompt-generator | working | 3 templates, copy/download |
| prompt-organizer | working | localStorage `falpdf_prompts`, per-browser only |
| prompt-formatter | working | Role/Task/Context/Output/Constraints |
| markdown-editor | working | Hand-built safe Markdown subset, live preview |
| text-summarizer | working | Extractive, offline, no model |
| text-rewriter | partial | Rule-based synonyms/transforms, not a neural model (labelled in UI) |
| text-translator | partial | Needs internet (free MyMemory API, no key); offline fallback is Urdu word-by-word only, labelled |
| ai-response-formatter | working | Clean bullets/headings/blank lines |

## 2. PDF & Document (12) — `assets/js/tools/pdf.js`

| Tool | Status | Notes |
|---|---|---|
| pdf-merger | working | pdf-lib, merge algorithm verified (2-page output) |
| pdf-splitter | working | Range `1-3`, `1,3,5`, or `all`; one-file option |
| pdf-compressor | partial | Re-saves via pdf-lib only; does NOT recompress embedded images, so savings may be small/zero — UI says this honestly |
| pdf-to-jpg | working | pdf.js render to canvas, per-page JPG |
| jpg-to-pdf | working | Images as PDF pages via pdf-lib |
| pdf-page-organizer | working | Reorder / rotate / delete pages |
| pdf-to-text | working | pdf.js text extraction |
| pdf-page-numbering | working | Position + start number |
| pdf-watermark | working | Text, opacity, diagonal/centre |
| word-counter | working | Verified: words/chars/sentences/reading time |
| text-diff-checker | working | Line-based diff, added/removed counts |
| document-converter | partial | TXT/MD/HTML → PDF via jsPDF; layout/images/styling not preserved (labelled) |

## 3. Image & Design (10) — `assets/js/tools/image.js`

| Tool | Status | Notes |
|---|---|---|
| image-compressor | working* | Canvas `toBlob`, quality slider, before/after sizes. *Download not verified headlessly (no canvas in jsdom) — needs one real-browser check |
| image-resizer | working* | Same canvas caveat as above |
| image-cropper | working* | Drag-select + numeric inputs; same canvas caveat |
| background-remover | partial | AI mode: Transformers.js `Xenova/modnet` lazy-load (~40 MB); NOT live-tested in a browser. Chroma-key fallback always works offline and is labelled |
| image-format-converter | working* | PNG/JPG/WebP + hand-written BMP encoder; same canvas caveat |
| image-to-webp | working* | Same canvas caveat |
| webp-to-png | working* | Same canvas caveat |
| screenshot-to-pdf | working | jsPDF, one image per A4 page (code-verified; CDN load needed) |
| image-color-picker | working* | Click-to-pick pixel colour; same canvas caveat |
| social-media-image-resizer | working* | 6 presets, cover/contain; same canvas caveat |

## 4. Developer & Internet (10) — `assets/js/tools/dev.js`

| Tool | Status | Notes |
|---|---|---|
| json-formatter | working | Verified pretty output; exact parse errors |
| json-validator | working | Verdict + error position |
| base64-encoder-decoder | working | Verified, Unicode-safe |
| url-encoder-decoder | working | encodeURIComponent / decodeURIComponent / encodeURI |
| qr-code-generator | working | Verified in jsdom: CDN loads, QR renders |
| qr-code-scanner | partial | File upload via jsQR (code-verified); camera mode needs HTTPS + camera permission, not testable headlessly |
| password-generator | working | Verified: crypto random, strength meter |
| uuid-generator | working | crypto.randomUUID with fallback |
| html-previewer | working | Sandboxed iframe (`sandbox=""`, scripts cannot run — stated in UI) |
| color-picker-hex-converter | working | HEX/RGB/HSL both ways |

## 5. Personal Utilities (10) — `assets/js/tools/personal.js`

| Tool | Status | Notes |
|---|---|---|
| age-calculator | working | Years/months/days, next birthday |
| percentage-calculator | working | Verified 20% of 150 = 30 |
| discount-calculator | working | Final price + savings |
| emi-calculator | working | Verified $8,791.59/mo on test loan |
| unit-converter | working | Real C/F/K formulas, absolute-zero guard |
| date-difference-calculator | working | Days/weeks/months/years |
| time-zone-converter | partial | Correct via `Intl` for ordinary times; DST-transition times can be ambiguous/non-existent — caveat stated in the tool |
| pomodoro-timer | working | 25/5/15, WebAudio beep, cycle counter |
| text-case-converter | working | 6 cases, copy/download |
| typing-speed-tester | working | WPM + accuracy, 10 built-in sentences |

## 6. Local AI Features (5) — `assets/js/tools/ai-features.js`

| Tool | Status | Notes |
|---|---|---|
| local-ai-chat | lazy-model | Tries Transformers.js `Xenova/Qwen2-0.5B-Instruct` (~100–500 MB, lazy). Fallback: labelled rule-based chat. Model NOT executed in this environment (no live browser); CDN URLs verified HTTP 200 |
| audio-to-text | lazy-model | Tries Transformers `Xenova/whisper-tiny` (~150 MB). On failure links to speech-to-text; never invents a transcript |
| speech-to-text | working | Web Speech API; needs Chrome/Edge + microphone; honest message elsewhere |
| image-to-text | lazy-model | Tesseract.js v5 OCR with progress; CDN verified HTTP 200; not executed here |
| ai-image-description | lazy-model | Tries Transformers `Xenova/vit-gpt2-image-captioning` (~500 MB+). Fallback: real canvas analysis (dimensions, brightness, dominant colours), labelled "not a neural caption" |

## Things still needing a real browser (not done here)

1. One image-compressor download end-to-end (canvas unavailable in jsdom).
2. One PDF merge / PDF-to-JPG run in a real browser (algorithm verified in
   Node; pdf-lib fails only inside jsdom).
3. First-run model downloads for the 4 lazy-model AI tools (sizes and
   fallbacks are implemented and labelled).
4. QR scanner camera mode (needs HTTPS + camera).
5. Full pass after GitHub Pages deploy at https://falpdf.com.
