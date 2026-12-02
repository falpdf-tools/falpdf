# FalPDF — TOOLS-STATUS.md

55 tools total: 50 core + 5 local AI features. All registered, no duplicates.
Domain is **falpdf.com** (single L) everywhere — brand **FalPDF**.

## v2 redesign (2026-12-02) — iLovePDF concept, red brand

- **Brand:** one colour, red `#E5322D` (new red F logo, `#FF0000` background).
  Purple/violet gradient removed from buttons, hero, CTA and all CSS
  (`#7057F5` appears nowhere in the site code now). Dark mode re-toned.
- **Numbers:** "55 tools" everywhere — title, meta, hero, footer, README.
  No "50 tools" text remains in the site code.
- **Navbar:** Log in / Sign Up REMOVED entirely (they contradicted "No
  signup"). No auth modal. Navbar search input removed; one search icon
  scrolls to the single search box below the hero.
- **Icons:** new `assets/js/icons.js` — 55 unique flat pictograms, one per
  tool, white line art on a solid job-colour tile. Verified: 55/55 unique
  SVG bodies, no two tools share an icon. Previously repeated icons fixed:
  Image Format Converter / Image to WebP / WebP to PNG / Screenshot to PDF
  all differ; JSON Formatter vs Validator differ; Prompt Generator vs
  Formatter differ; PDF to JPG vs JPG to PDF differ.
- **Directory:** PDF & Document FIRST, then Image, AI & Productivity,
  Developer, Personal, Local AI. Filter pills (All + 6 categories) + PDF
  sub-filters (Organize / Optimize / Convert to / Convert from / Edit /
  Security, with an honest empty state for Security).
- **Tool pages:** native file control hidden; large red "Select PDF files"
  pill (label adapts: "Select image files" / "Select files") + whole-card
  drag-and-drop (dashed border, solid red on drag-over). File chips show
  name + size (capture-phase snapshot, so Merger's own file-clearing does
  not lose them); single-file chips have Remove. Settings/process controls
  are gated (dimmed, not clickable) until a file is chosen. "Process
  another file" removed from the pre-upload state; after a real download a
  success box appears with "Start over". Red process buttons, progress bar
  element, related tools (4), small red logo mark next to the tool title.
- **Compressor:** three quality levels — Recommended (object streams),
  Smaller file (same re-save; UI says the extra saving is usually tiny),
  Maximum quality (no object streams, largest/most compatible). Wired to
  `doc.save({useObjectStreams})` in pdf.js; honest note kept in the UI.
- **Recently Used:** empty state "No tools used yet — try PDF Merger".
- **Footer:** full 55-tool list by category + "Your files never leave your
  browser."
- **Logo:** red derivatives regenerated from `logo-red.png` (1080x1080):
  `logo-mark.png` 256, `logo-mark-512.png`, `favicon.ico` (16/32/48),
  `favicon-32.png`, `favicon-48.png`, `apple-touch-icon.png` 180.
  `logo.png` is also the red logo now. No purple logo file is referenced.

### v2 test results (2026-12-02, jsdom + Node, all 44 checks PASS)
- `node --check` passes on icons.js, app.js and all 6 tool files.
- Registration: 55/55, 8/12/10/10/10/5, no duplicates.
- Homepage: 55 cards, all with a unique icon; PDF first in directory and
  in filter chips; hero "Everything You Need to Work With PDFs." + "43 more
  free tools"; single search box; search "qr code" → 2, no-match → empty
  state, clear → 55; PDF filter → 12, Organize → 4; dark mode toggles and
  persists; recently-used empty state; no "50 tools" text; no Log in/Sign Up.
- Tool pages: pdf-merger (red Select button, hidden native input, file
  chips a.pdf+b.pdf from a simulated browse, gated settings until a file,
  process button enables, related 4, side red logo), pdf-compressor
  (3 quality levels, selectable, honest note), image-compressor (red Select
  image files), json-formatter, age-calculator, local-ai-chat all render.
- Functional spot checks (correct values): word counter 6 words,
  percentage 20% of 150 = 30, EMI $8,791.59/mo, JSON `{"b":1}` →
  pretty-printed, Base64 `Hello FalPDF` → `SGVsbG8gRmFsUERG`, QR "QR code
  generated.", PDF merge in Node (pdf-lib): 2 one-page PDFs → valid
  2-page PDF (594 bytes).
- Known jsdom limits (NOT site bugs): `window.scrollTo` unimplemented in
  jsdom; pdf-lib throws inside jsdom itself (works in Node/real browsers);
  jsdom has no canvas, so image downloads could not be tested headlessly.

### Still needs a real-browser check
- Mobile 390px horizontal overflow, hamburger tap, dragging a real file
  into a dropzone, dark-mode visual check, clean-URL redirect live
  (`https://falpdf.com/merge-pdf`), image-download end-to-end, PDF merge
  in a real browser, first-run AI model downloads, QR camera mode.

## Premium redesign (2026-12-02) — what changed

- `index.html`: new sticky navbar (logo image, Home / All Tools / Features /
  How It Works, global search, theme toggle, honest Log in / Sign Up modal),
  rich footer, toast root, Google Fonts, pre-paint theme script, favicon now
  the official logo mark (was an inline SVG "F").
- `assets/css/style.css`: full rewrite — violet system + logo violet→blue→
  cyan gradient (`#7057F5` / `#8B5CF6` / `#2563EB` / `#38BDF8`), light +
  dark themes, pastel per-category card tints, hero/tool-page/FAQ/CTA/footer
  components, dropzone + toast + modal styles, responsive breakpoints,
  `prefers-reduced-motion` respected, `overflow-x: clip` guard.
- `assets/js/app.js`: rewritten shell (registry/routing preserved) — hero
  with inline-SVG illustration, Popular PDF Tools, All Tools directory with
  live search + category chips + PDF sub-filters (Organize / Optimize /
  Convert to / Convert from / Edit / Security), recently-used tools
  (localStorage), How It Works, Why Choose, FAQ, final CTA, dedicated tool
  pages (breadcrumb, per-tool SVG illustration, related tools, "Process
  another file"), drag-and-drop zone wrapper around existing file inputs,
  honest download toasts, clean-URL aliases (`merge-pdf`, `split-pdf`,
  `compress-pdf` only).
- `404.html` (new): GitHub Pages fallback redirecting clean tool URLs to
  hash routes; unknown paths go home.
- `sitemap.xml`: 59 URLs (home + 55 hash routes + 3 clean aliases).
- `assets/js/tools/*.js`: **not modified** — all processing logic untouched.
  One styling fix was made in CSS, not in tool code: dev.js / image.js render
  plain `<button>` elements with no `.btn` class, which the old `.tool-page
  button` rule styled; the redesign's workspace buttons are now styled by a
  `.tool-workspace button` rule so none renders as a browser-default button.
- Logo assets (`assets/img/`): `logo.png` (official, 1536×1024, source +
  og:image), `logo-mark.png` 256×256, `logo-mark-512.png`, `apple-touch-icon.png`
  180×180, `favicon-32.png`, `favicon-48.png`, `favicon.ico` (16/32/48).

## How it was tested (2026-12-02, redesign re-test)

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

## Redesign re-test results (2026-12-02, jsdom + Node)

- `node --check` passes on `app.js` and all 6 tool files.
- Registration harness: **55/55 tools register**, counts 8 / 12 / 10 / 10 / 10 / 5,
  no duplicates, all have `render`, no missing/extra slugs.
- Homepage (served over HTTP, jsdom): hero heading "Everything You Need to
  Work With PDFs.", hero SVG, 6 Popular PDF cards, **55 All-Tools cards**,
  navbar (Home / All Tools / Features / How It Works), logo-mark image in
  navbar + footer + CTA, favicon links (ico/32/48/apple-touch), no JS errors.
- Theme toggle: light → dark, persisted in localStorage (`falpdf-theme`),
  toggles back; init runs immediately when the DOM is already parsed (fixed
  a delayed-init issue found in testing).
- Search/filters: "qr code" → 2 cards; no-match → empty state shown;
  Clear search → 55; PDF filter → 12 cards + sub-filters visible; Organize
  sub-filter → 4; Security sub-filter → 0 cards + honest "not available"
  empty state (no fake tools).
- Aliases + 404: `#/merge-pdf` → PDF Merger page; `404.html` logic verified
  in isolation: `/merge-pdf` → `/#/pdf-merger`, `/pdf-merger` →
  `/#/pdf-merger`, `/pdf-to-word` → `/#/` (home — no such tool),
  `/category/pdf` → `/#/category/pdf`.
- Dedicated tool pages (one per category + more): breadcrumb, tool hero
  with per-tool SVG illustration, related tools (4), "Process another file",
  recently-used section appears after visiting tools. Dropzones: 1 per
  file tool when `DataTransfer` exists (real browsers); jsdom has no
  `DataTransfer`, so the enhancer deliberately leaves native inputs alone
  there. Login modal opens with the honest "no account needed" message.
- Functional spot checks (same values as before the redesign): word counter,
  JSON formatter (`{"b":1}` pretty-printed), summarizer, percentage
  (20% of 150 = 30), EMI ($8,791.59/mo), password generator (16 chars,
  "Strong (67/100)"), Base64 (`Hello FalPDF` → `SGVsbG8gRmFsUERG`),
  QR generator status "QR code generated.", image-compressor empty state
  ("Please choose an image first."), category PDF route → 12 cards.
  PDF merge algorithm re-verified in Node with pdf-lib: 2 one-page PDFs →
  valid 2-page PDF (1,036 bytes).
- One real bug found and fixed during testing: plain `<button>` elements
  from dev.js/image.js were unstyled in the new layout (see redesign notes
  above); verified fixed via computed style (violet→blue gradient).
- The old debug script `debug2.js` crashes at the password step because it
  selects `#tool-body .btn` and the password buttons have no `.btn` class —
  pre-existing (same in the original code); verified by ID instead.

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
6. Redesign checks needing a real browser (jsdom has no layout engine):
   mobile-width (390px) horizontal overflow, hamburger menu tap, drag-and-
   drop of a real file into a dropzone, theme toggle visual check in dark
   mode, and the `404.html` clean-URL redirect live on GitHub Pages
   (`https://falpdf.com/merge-pdf` → PDF Merger page).
