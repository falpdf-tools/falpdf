# FalPDF — TOOLS-STATUS.md

55 tools total: 50 core + 5 local AI features. All registered, no duplicates.
Domain is **falpdf.com** (single L) everywhere — brand **FalPDF**.
Founder Story page: `/founder` (The Story Behind FalPDF | Raja Umar Ahmed). Footer on all pages: © 2026 RUAStudios. All rights reserved. FalPDF — A product by RUAStudios.

## Audit fixes (2026-12-03) — built + tested locally, NOT yet deployed

Full audit: `~/workspace/goals/falpdf-tools-website/hidden_files/tool-audit-2026-12-03.md`
(55 tools, real Chrome desktop + 390px, live copy): **PASS 43, FAIL 2, PARTIAL 5,
CANNOT-VERIFY 5.** This section fixes the FAILs and the P1/P2 items. Built on top
of the Gemini batch above — none of it reverted.

- **P0-1 PDF Splitter — was BROKEN, now fixed.** `assets/js/tools/pdf.js` called
  `src.copyPages(src, …)` (copying pages from a document into itself), which
  throws "page passed to addPage was from a different (foreign) PDF document".
  Fixed in both modes (one-file and one-PDF-per-page) to `out.copyPages(src, …)`
  with a new `out` document, exactly as the merger does. **Correction:** the
  table below previously listed the splitter as "working" — that was wrong;
  only the merger had ever been verified. Verified: Node repro (old call throws
  the exact error, new call works), real Chrome e2e (one-file `my-split-1-2.pdf`
  valid 2 pages; per-page `part-1/2/3.pdf` valid 1 page each).
- **P0-2 PDF Page Organizer — was BROKEN, now fixed.** Same bug, same fix
  (`out.copyPages(src, …)`). **Correction:** also previously listed as
  "working" in error. Verified in real Chrome: upload 3-page PDF, rotate page 1
  + reorder, Apply & Download → valid 3-page PDF, exactly one page rotated 90°.
- **P1-1 Download race — fixed.** `app.js` `downloadBlob` revoked the blob URL
  after 800 ms; Chrome could still be fetching it, logging
  `blob:… :: net::ERR_FILE_NOT_FOUND` and killing downloads on slow phones.
  Revoke is now 4000 ms (matching pdf.js's own fallback). Also fixed a second,
  pre-existing source of the same console error: `image.js` `loadImageFromFile`
  revoked the source-file blob URL in `img.onload`, which Chrome re-fetched
  and logged as failed. The URL is no longer revoked (it only aliases the
  user's File, already held in memory; freed on page leave). Verified: no blob
  ERR_FILE_NOT_FOUND on any e2e download.
- **P1-2 Rename before download — added on EVERY file-producing tool.** The
  success box now shows a filename text field (`#download-name`) pre-filled
  with the auto name, next to the Download button, visible BEFORE the download
  click; the download uses the entered name. Sanitised by `sanitizeFilename()`
  (strips `/ \ < > : " | ? *` + control chars, collapses spaces, always keeps
  the original extension — typing `report` for `merged.pdf` gives
  `report.pdf`, typing `report.txt` also gives `report.pdf` — falls back to
  the auto name when empty, 120-char cap). Multi-file tools (splitter per-page,
  pdf-to-jpg) keep direct downloads with their own in-workspace name fields
  (`#pdf-splitter-name`, `#pdf-to-jpg-name`). **Root cause found while testing:**
  the first build passed the bare fallback `'download'` (no extension) into
  `sanitizeFilename` inside `downloadBlob`, which stripped the user's extension
  and Chrome re-added its own canonical one (image/jpeg → `.jpeg`, so
  `small-photo.jpg` landed as `small-photo.jpeg`). Fixed: the name itself is
  now the fallback. Verified in real Chrome: merge `my-merge.pdf`, splitter
  `my-split-1-2.pdf`, organizer `reordered.pdf`, compressor `small-photo.jpg`,
  webp `photo.webp`, document-converter `notes.pdf`, QR `my-qr.png`, summarizer
  `my-summary.txt` — all land with the exact typed name and open correctly.
- **P2 text-summarizer — dedupe.** Repeated sentences in the input no longer
  repeat in the summary (normalised + filtered before scoring). Verified:
  a sentence repeated 3× in the input appears once in the output.
- **P2 text-rewriter — honest "no changes".** When the local rules find no
  synonyms, the UI now says "No words changed — the local rules found no
  synonyms for this text. Try different wording, or use Rewrite with Gemini
  (AI)." instead of silently returning the input.
- **Mobile quick wins (CSS only, `style.css`):** footer collapses at ≤700px
  (columns stack, the full 55-tool link lists hide behind the last column —
  Company links stay visible); tool hero shrinks (illustration 347 → 180px,
  icon 56px, h1 28px); the "Files stay in your browser" meta-chip removed
  from tool pages and the privacy line deduped (4 → 2 on file tools,
  2 → 1 on text tools). Measured at 390px, local Chrome, before → after:
  homepage 21,574 → 20,303 px; footer 2,012 → 761 px; hero 347 → 223 px;
  Merge PDFs button 635 → 482 px down. No horizontal overflow anywhere
  (scrollWidth 390 on all pages). Desktop layout, brand `#E5322D`, Design B
  structure, founder guard, noGate and Gemini settings boxes unchanged.
- **Tests (2026-12-03, local server + real Chrome for Testing 159 + jsdom 31):**
  real-Chrome e2e **38 passed / 0 failed** (merge/split/organize/compress/
  converter/QR/image tools + rename + sanitise + summarizer/rewriter);
  jsdom suite **20 passed / 0 failed** (all 55 tools render with the rename
  box; merger/compressor/document-converter offer flows; sanitise cases;
  revoke timing; mobile CSS rules). No `#FF0808`, no `AIza` in code.
  jsdom limits (NOT site bugs): splitter/organizer/pdf-to-jpg render page
  thumbnails on a `<canvas>` (jsdom has none) — covered by real Chrome
  instead; pdf-to-text's pdf.js path needs `structuredClone` (jsdom lacks
  it); pdf-lib must load inside the jsdom realm, not pre-seeded from Node
  (cross-realm ArrayBuffer fails pdf-lib's instanceof check).
- **Deploy list:** combined Gemini batch + these fixes at
  `~/workspace/goals/falpdf-tools-website/hidden_files/deploy-list-combined-2026-12-03.txt`.
  **Do NOT deploy until Raja approves.**

## Gemini integration (2026-12-03) — 9 tools, built + tested locally, NOT yet deployed

- **Shared client:** `assets/js/gemini.js` (loaded after `app.js` on all 71 pages). Model `gemini-3.5-flash-lite` (default; `gemini-2.5-flash` is retired, full `gemini-3.5-flash` refuses free-tier calls under load — never defaulted). Endpoint `POST .../v1beta/models/gemini-3.5-flash-lite:generateContent`, header `x-goog-api-key`, reply at `candidates[0].content.parts[0].text`. `FalPDFGemini.generate({prompt, media})`, `isConfigured()`, `getKeyStatus()` (`proxy`/`key`/`none`).
- **Key sources (in order):** (a) proxy URL setting `falpdf_gemini_proxy` (empty by default; calls go to the proxy with NO key header); (b) visitor's own key, setting `falpdf_gemini_key` in localStorage, entered once in each tool's "AI (Gemini) settings" panel, with Remove key + link to Google AI Studio. **No key is embedded anywhere** (grep `AIza` = 0 across the project; the redaction regex is built from string parts so no key-like literal appears in source). Errors are honest (429 busy/quota, 401/403 key rejected, 404 model, network) and every tool falls back to its offline method.
- **Tools:** text-summarizer, text-rewriter, text-translator, ai-prompt-generator, ai-response-formatter (ai.js); local-ai-chat, audio-to-text, image-to-text, ai-image-description (ai-features.js). Each has an "AI (Gemini)" action button + a mode line ("AI (Gemini) ready — your text is sent to Google Gemini" vs "Offline mode — nothing leaves your browser"). Text capped at 50,000 chars (warn above 20,000); media capped at 12 MB.
- **Honesty:** Privacy Policy gained an "AI tools (Gemini)" section (+ Gemini settings in the stored-data list, last updated 3 Dec 2026). Footer line on all 71 pages now reads "Your files stay in your browser — except AI tools, which send content to Google Gemini only when you use them."
- **Proxy (prepared, NOT deployed):** `hidden_files/gemini-proxy-worker.js` + `gemini-proxy-README.md` — Cloudflare Worker, POST only, CORS for falpdf.com (+ localhost), secret `GEMINI_API_KEY`, rejects non-POST/oversized bodies, returns `{text}`.
- **Tests:** node --check on all touched JS; jsdom suite (9 tools render, offline fallback with no key, stubbed Gemini success + 429 paths); real-Chrome 390px local test; 2 standalone previews (`~/workspace/falpdf-gemini-summarizer-preview.html`, `~/workspace/falpdf-gemini-chat-preview.html`) for Raja to test with his own key. Live-key end-to-end NOT done here (parent verified the raw API separately). CORS preflight to the Gemini endpoint was checked (see test notes).
- **Deploy list:** new `assets/js/gemini.js`, `assets/js/tools/ai.js`, `assets/js/tools/ai-features.js`, `assets/css/style.css`, all 71 HTML files (script tag + footer line), `TOOLS-STATUS.md`. Privacy page is inside the 71.

## P0 SEO (2026-12-02) — prerendered homepage (C1) + alias canonical fix (C2)

- **P0-1 — Homepage prerendered.** `index.html` shipped an empty
  `<main id="app">`; hero, H1, grid, FAQ were JS-only. Generator
  `/tmp/gen-homepage.js` (build-time only, NOT deployed) calls the REAL
  `homeHTML()` from `assets/js/app.js` (exposed as `window.FALPDF.homeHTML`)
  with the REAL registry (55 tools, parsed from `assets/js/tools/*.js`) and
  REAL icons, and writes the result as static HTML into `<main id="app">`.
  Static content: H1, search box, filter pills, 61 cards (55 all-grid + 6
  Popular, each with real icon SVG, title, description, clean-URL link), Why
  Choose, How It Works, all 7 FAQs as static text, CTA band. Static card
  links use clean canonical URLs (`/merge-pdf` etc. for the 3 aliased
  tools). `index.html` 26,196 → 95,156 bytes; head (title/meta/canonical/
  JSON-LD) untouched. Hydration: `route()` binds events to the static
  markup instead of replacing it (once per page load); `bindHome()` refreshes
  the Recently used section from localStorage. Search, filters, dark mode,
  hamburger, tool routing, recently-used all work as before.
- **P0-2 — Alias canonical fix.** Primaries: `/merge-pdf`, `/split-pdf`,
  `/compress-pdf`. Secondaries `/pdf-merger`, `/pdf-splitter`,
  `/pdf-compressor` still open the tool, but their canonical + og:url +
  JSON-LD URLs point at the primary; the 3 files are now byte-identical to
  their primaries. Sitemap: 63 → **60 URLs** (secondaries removed).
  `llms.txt`: links point at primaries + alternate-URL note. Hash routes
  and `404.html` unchanged.
- **Generator warning:** `/tmp/gen-tool-pages.js` predates P0-2 and would
  regenerate the secondaries with self-referencing canonicals (and its
  sitemap cross-check expects 55 tool URLs). Do NOT re-run it without
  updating its canonical logic. It also requires an empty `<main id="app">`
  placeholder in `index.html`, which the homepage prerender removed.
- **Known leftover (minor):** related-tool links on tool pages still point
  at the secondary slugs for the 3 tools; the canonical consolidates them.
  P1 cleanup.

## SEO fix (2026-12-02) — prerendered tool pages: clean URLs now return HTTP 200

- **The problem (found by Google Search Console):** the site was a hash-routed
  SPA, so GitHub Pages returned HTTP 404 for clean URLs like `/merge-pdf`.
  A browser showed the tool (404.html redirected to the hash route), but
  Googlebot saw a 404 and Search Console rejected indexing for `/merge-pdf`.
  All 55 tool pages were unindexable. The homepage was fine (real
  index.html, 200, indexing requested).
- **The fix:** every clean URL is now a REAL static page —
  `/<slug>/index.html` for all 55 tools plus the 3 aliases
  (`/merge-pdf`, `/split-pdf`, `/compress-pdf`) = 58 pages. Each page has
  real crawlable content: tool-specific `<title>`, meta description,
  canonical to its own clean URL, H1 with the tool name, a plain-language
  description, a 3-step "How to use" block, related tools (same category,
  clean-URL links), and JSON-LD (SoftwareApplication + BreadcrumbList).
  Each page loads the SAME app (same CSS, app.js, icons.js, tools/*.js) and
  opens THAT tool on load, so a human visitor gets the fully working tool,
  not a dead page.
- **How it was built:** generator `/tmp/gen-tool-pages.js` (build-time only,
  NOT deployed) reads the REAL registry from `assets/js/tools/*.js` (slug,
  name, category, desc) and icons from `assets/js/icons.js`, cross-checks
  all 55 slugs against `sitemap.xml`, and writes the 58 pages from the
  `index.html` template — so pages cannot drift from the real tools. No
  hand-written copy-paste pages. `google19427044bf261ac5.html` (Search
  Console verification) was NOT touched.
- **Routing (app.js):** path-based routing added IN ADDITION to hash routing.
  `route()` now resolves the tool from `location.pathname` when there is no
  hash (`/merge-pdf/` opens PDF Merger); a hash (`#/pdf-splitter`) still
  wins when present, so in-app navigation is unchanged. `404.html` stays
  as the fallback for truly unknown paths. All asset references are now
  root-absolute (`/assets/...`) so pages work from any subdirectory; the
  homepage is unchanged in behaviour (still serves from `/`).
- **Sitemap / robots / llms.txt:** unchanged — the 59 clean URLs in
  `sitemap.xml` are now real pages (lastmod 2026-12-02). No fake tools
  added; no server uploads added.

### SEO-fix test results (2026-12-02, local HTTP server + jsdom + Node)
- `node --check` passes on app.js, icons.js and all 6 tool files.
- curl over `python3 -m http.server` in the project root: **124 pass / 0
  fail** — every sitemap URL checked twice (`/slug` follows the directory
  redirect to 200; `/slug/` is the direct 200), plus `/`, `/sitemap.xml`,
  `/robots.txt`, `/llms.txt`, `/assets/js/icons.js`, `/assets/css/style.css`,
  `/404.html`, and `/google19427044bf261ac5.html` (200, byte-identical to
  the file in the repo).
- Per-page content checks (58 pages, read from disk): **465 pass / 0 real
  fail** — every page has its own tool title, H1, canonical, SoftwareApplication
  + BreadcrumbList JSON-LD, `robots index, follow`, and ≥4 related-tool
  links; no homepage JSON-LD (WebSite/ItemList) leaks into any tool page.
  (Two initial "failures" were the check script not unescaping `&amp;` in
  "Colour Picker &amp; HEX Converter" — the page itself is correct.)
- jsdom harness `/tmp/seo-test/test.js`: **24 pass / 0 fail** — homepage
  still renders 55 cards with 55 unique icons; `/merge-pdf/` renders PDF
  Merger with the red "Select PDF files" button, hidden native input,
  breadcrumb, 4 related tools, and the URL stays clean (no hash redirect);
  `/pdf-compressor/` renders; hash route `#/pdf-splitter` still works;
  functional spot checks: JSON `{"b":1}` pretty-prints, word counter
  6 words, percentage 20% of 150 = 30, Base64 `Hello FalPDF` →
  `SGVsbG8gRmFsUERG`, PDF merge in Node (pdf-lib): 2 one-page PDFs →
  valid 2-page PDF. (First harness run was 20/24: the homepage loads
  needed a longer wait and the Base64 check read `textContent` instead of
  the output textarea's value — both harness bugs, fixed, re-run 24/24.)
- Known jsdom limits (NOT site bugs): `window.scrollTo` unimplemented;
  pdf-lib throws inside jsdom itself (works in Node/real browsers);
  jsdom has no canvas. No Chromium/Firefox binary on this machine, so no
  headless screenshots were possible here.

### Still needs a real-browser / Search Console check (after redeploy)
- Google re-crawl after redeploy, then Search Console URL Inspection
  re-test of `/merge-pdf` (must now show 200, not 404) and "Request
  indexing" again; watch the sitemap's 59 pages move from "Discovered"
  to indexed over the following days.
- Mobile 390px on a real phone (horizontal overflow, hamburger tap,
  pills scrolling), desktop 1440px visual check, dragging a real file
  into a dropzone, dragging a real LARGE file (200+ MB PDF) end-to-end,
  dark-mode visual check, image-download end-to-end, PDF merge in a real
  browser, first-run AI model downloads, QR camera mode.

## v3 redesign (2026-12-02) — icons redrawn, iLovePDF homepage, responsive, SEO/AEO, large files

- **Icons v3 (the main fix):** all 55 icons redrawn as full 64x64 FILLED
  pictograms in `assets/js/icons.js` — a pale tinted document behind, a
  saturated solid rounded-square tile in front, and a bold white symbol that
  says the verb (Merger = two pages joining, Splitter = one page dividing,
  Compressor = page shrinking with inward arrows, PDF to JPG = page turning
  into a photo, Watermark = diagonal stamp, QR = finder-square grid,
  Password = key, and so on). One consistent grid/fill rule across the set;
  the old thin 24x24 line-art icons are gone. Icons render at 68px on cards
  and 76px on tool pages (also readable at 32px). The tile is drawn inside
  the SVG now, so `.tool-ico` is transparent — `app.js` renders
  `<svg viewBox="0 0 64 64">` with no stroke wrapper. Visual check: every
  icon rendered with rsvg-convert and eyeballed on contact sheets at 64px
  and 32px (white + dark). Five icons were rebuilt after looking:
  pdf-splitter (first version read as a robot face), pdf-compressor +
  image-compressor (corner ticks read as check-marks → true inward arrows),
  image-resizer (ticks read as quotation marks → diagonal expand arrows),
  screenshot-to-pdf (monitor + page merged into one blob → re-laid out),
  pomodoro-timer (leaf was a speck → two clear leaves + stem). Parent
  re-rendered and re-checked the fixed six after the icon worker finished.
- **Homepage (iLovePDF-like):** centred hero — eyebrow, H1, one supporting
  line, one search box; NO competing CTA buttons and NO generic hero
  illustration (removed). Filter pills directly under the hero (All, PDF
  first, then Image / AI / Developer / Personal / Local AI + PDF
  sub-filters). Cards: white, rounded, thin grey border, equal height, one
  big icon + bold title + 1–2 line description, NO category pill on the
  card. Popular PDF Tools (6) first, then the full directory. FAQ expanded
  to 7 questions (added an honest file-size-limit answer).
- **Responsive:** container widened to 1440px (full desktop size), grid
  5 cols ≥1280px / 4 at ~1024 / 3 at ~900 / 2 at ~640 / 1 at ~390.
  Mobile: working hamburger (tap-tested in jsdom), filter pills scroll
  horizontally, primary buttons full-width on tool pages, file chips stack,
  44px touch targets, no horizontal overflow by design (audit: no 100vw,
  no fixed widths that overflow at 390px). `prefers-reduced-motion` kept.
- **SEO + AEO:** canonical, ~150-char meta description, OG + Twitter cards
  (logo-mark-512.png), theme-color #E5322D, robots meta index,follow,
  JSON-LD (WebSite + WebApplication + FAQPage + ItemList of 55 tools,
  generated from the real registry and the visible FAQ — the generator is
  /tmp/gen-jsonld.js; JSON-LD FAQ verified to match the visible FAQ
  exactly in the jsdom harness). `sitemap.xml` regenerated: 59 REAL clean
  URLs (home + 55 `/slug` + 3 aliases; hash fragments removed — 404.html
  already redirects every clean `/slug` to its hash route). `robots.txt`
  points to the sitemap. New `llms.txt` lists all 55 tools with one-line
  descriptions and clean URLs. No ranking guarantee and no fake claims
  anywhere ("best"/"#1"/fake reviews: none).
- **Large files:** audit found NO artificial size cap in pdf.js / image.js /
  ai-features.js. PDF tools already read with `file.arrayBuffer()` and show
  a processing status ("Merging …"). Added: (1) shared dropzone warning
  for any file over 200 MB, shown BEFORE processing ("may be slow or fail
  on a low-memory device; nothing is uploaded"); (2) Image Compressor
  step-downscales images above ~50 megapixels and says so in the result;
  (3) indeterminate progress bar on tool pages while a tool works, hidden
  on download / Done / failure; (4) file size on every file chip and
  before→after size on success (already there, kept). Real limits
  documented below. No server uploads added.
- **Large-file limits (honest, documented):** no fixed site limit — the
  limit is the device's browser memory. PDFs: pdf-lib loads the whole file
  into memory, so a 500 MB PDF can fail on a 4 GB phone but usually works
  on desktop; merger loads all files at once. Images: canvas memory caps
  apply; >50 MP images are downscaled in steps. Audio-to-text: Whisper-tiny
  model download ~150 MB on first use; Local AI Chat model ~100–500 MB.
  QR camera needs HTTPS + camera permission. These were NOT live-tested
  with real 200+ MB files in this environment (see "still needs a
  real-browser check").

### v3 test results (2026-12-02, jsdom + Node)
- `node --check` passes on icons.js, app.js and all 6 tool files.
- jsdom harness `/tmp/v3test.js`: 74 pass / 0 fail on the final re-run
  (after the v3 icons landed). Covered: 55/55 register, 55 unique icons,
  PDF first, "55 tools" everywhere, no "50 tools", no Log in/Sign Up, no
  violet #7057F5, hero (no CTA, filters under hero), search "qr code" → 2,
  no-match empty state, PDF filter → 12, Organize → 4, dark mode toggle,
  hamburger open/close, merger page (red Select button, hidden native
  input, file chips a.pdf + b.pdf, has-file gating), >200 MB file shows
  the large-file warning, compressor 3 quality levels selectable,
  image-compressor red Select button, json-formatter / age-calculator /
  local-ai-chat render, JSON-LD parses + FAQ matches visible FAQ exactly,
  ItemList 55, sitemap 59 real URLs no hashes, robots → sitemap, llms.txt
  55 links, CSS breakpoints 5/4/3/2/1, scrollable pills, 44px touch
  targets, reduced-motion. (First run was 72/74: the filled-pictogram
  check failed against the old v2 icons, and the 420px check was a harness
  regex typo — both fixed, re-run 74/74.)
- Functional spot checks (corrected harness `/tmp/v3func.js`, over HTTP):
  JSON `{"b":1}` → pretty-printed, Base64 `Hello FalPDF` →
  `SGVsbG8gRmFsUERG`, word counter 6 words, percentage 20% of 150 = 30,
  EMI $8,791.59/mo, QR "QR code generated.", PDF merge in Node (pdf-lib):
  2 one-page PDFs → valid 2-page PDF (594 bytes). (The older v2 harness
  reported JSON/Base64 as FAIL because it read a `.output` div; the tools
  write to output textareas — re-checked against the real textareas, both
  correct.)
- Known jsdom limits (NOT site bugs): `window.scrollTo` unimplemented in
  jsdom; pdf-lib throws inside jsdom itself (works in Node/real browsers);
  jsdom has no canvas, so image downloads could not be tested headlessly.
  No Chromium/Firefox binary exists on this machine, so no headless
  screenshots at 390px / 1440px were possible here.

### Still needs a real-browser check
- Mobile 390px on a real phone (horizontal overflow, hamburger tap,
  pills scrolling), desktop 1440px visual check, dragging a real file
  into a dropzone, dragging a real LARGE file (200+ MB PDF) end-to-end,
  dark-mode visual check, clean-URL redirect live
  (`https://falpdf.com/merge-pdf`), image-download end-to-end, PDF merge
  in a real browser, first-run AI model downloads, QR camera mode.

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
| ai-prompt-generator | working + Gemini AI mode | 3 offline templates; Gemini generates real prompts from a topic when configured, fallback to templates |
| prompt-organizer | working | localStorage `falpdf_prompts`, per-browser only |
| prompt-formatter | working | Role/Task/Context/Output/Constraints |
| markdown-editor | working | Hand-built safe Markdown subset, live preview |
| text-summarizer | working + Gemini AI mode | Real Gemini summary when configured; extractive offline fallback. Repeated input sentences are deduped in the output (fixed 2026-12-03) |
| text-rewriter | partial + Gemini AI mode | Real Gemini rewrite when configured; rule-based synonyms/transforms offline fallback (labelled). When the rewrite is identical to the input, the UI now says so honestly (fixed 2026-12-03) |
| text-translator | partial + Gemini AI mode | Gemini first when configured, then MyMemory (no key), then offline Urdu word-by-word fallback (labelled) |
| ai-response-formatter | working + Gemini AI mode | Gemini clean-up when configured; rule-based offline cleaning buttons as fallback |

## 2. PDF & Document (12) — `assets/js/tools/pdf.js`

| Tool | Status | Notes |
|---|---|---|
| pdf-merger | working | pdf-lib, merge algorithm verified (2-page output) |
| pdf-splitter | working (fixed 2026-12-03) | Was BROKEN (copyPages called on the source document → foreign-document error; audit FAIL). Fixed to `out.copyPages(src, …)` in both modes; verified Node repro + real Chrome (one-file + per-page). Rename field `#pdf-splitter-name` (defaults `split-pages` one-file / `page` per-page). Range `1-3`, `1,3,5`, or `all`; one-file option |
| pdf-compressor | partial | Re-saves via pdf-lib only; does NOT recompress embedded images, so savings may be small/zero — UI says this honestly (and says so again when the file grows). Rename before download added 2026-12-03 (`compressed.pdf` offer, verified in real Chrome) |
| pdf-to-jpg | working | pdf.js render to canvas, per-page JPG |
| jpg-to-pdf | working | Images as PDF pages via pdf-lib |
| pdf-page-organizer | working (fixed 2026-12-03) | Was BROKEN (same copyPages bug as the splitter; audit FAIL). Fixed to `out.copyPages(src, …)`; verified in real Chrome (reorder + rotate → valid 3-page PDF, rotation kept). Reorder / rotate / delete pages; rename before download added (`organized.pdf` offer) |
| pdf-to-text | working | pdf.js text extraction |
| pdf-page-numbering | working | Position + start number |
| pdf-watermark | working | Text, opacity, diagonal/centre |
| word-counter | working | Verified: words/chars/sentences/reading time |
| text-diff-checker | working | Line-based diff, added/removed counts |
| document-converter | partial | TXT/MD/HTML → PDF via jsPDF; layout/images/styling not preserved (labelled) |

## 3. Image & Design (10) — `assets/js/tools/image.js`

| Tool | Status | Notes |
|---|---|---|
| image-compressor | working | Canvas `toBlob`, quality slider, before/after sizes. Download + rename verified end-to-end in real Chrome 2026-12-03 (`small-photo.jpg` lands with the exact typed name); the old blob-revoke console error in `loadImageFromFile` is fixed |
| image-resizer | working* | Same canvas caveat as above |
| image-cropper | working* | Drag-select + numeric inputs; same canvas caveat |
| background-remover | partial | AI mode: Transformers.js `Xenova/modnet` lazy-load (~40 MB); NOT live-tested in a browser. Chroma-key fallback always works offline and is labelled |
| image-format-converter | working* | PNG/JPG/WebP + hand-written BMP encoder; same canvas caveat |
| image-to-webp | working | Download + rename verified end-to-end in real Chrome 2026-12-03 (`photo.webp`) |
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
| local-ai-chat | lazy-model + Gemini AI mode | Gemini chat (no download) when configured; else tries Transformers.js `Xenova/Qwen2-0.5B-Instruct` (~100–500 MB, lazy), fallback: labelled rule-based chat. Model NOT executed in this environment (no live browser); CDN URLs verified HTTP 200 |
| audio-to-text | lazy-model + Gemini AI mode | Gemini transcription (audio upload, 12 MB cap) when configured; else tries Transformers `Xenova/whisper-tiny` (~150 MB). On failure links to speech-to-text; never invents a transcript |
| speech-to-text | working | Web Speech API; needs Chrome/Edge + microphone; honest message elsewhere |
| image-to-text | lazy-model + Gemini AI mode | Gemini vision OCR when configured; else Tesseract.js v5 OCR with progress; CDN verified HTTP 200; not executed here |
| ai-image-description | lazy-model + Gemini AI mode | Gemini vision caption when configured; else tries Transformers `Xenova/vit-gpt2-image-captioning` (~500 MB+). Fallback: real canvas analysis (dimensions, brightness, dominant colours), labelled "not a neural caption" |

## Things still needing a real browser (not done here)

1. ~~One image-compressor download end-to-end (canvas unavailable in jsdom).~~
   DONE 2026-12-03 — verified in real Chrome (compressor + webp downloads,
   custom names, no console errors).
2. ~~One PDF merge / PDF-to-JPG run in a real browser (algorithm verified in
   Node; pdf-lib fails only inside jsdom).~~ DONE 2026-12-03 — merge, split
   (both modes), organize (reorder + rotate), compress and pdf-to-jpg all
   verified end-to-end in real Chrome with valid downloads.
3. First-run model downloads for the 4 lazy-model AI tools (sizes and
   fallbacks are implemented and labelled).
4. QR scanner camera mode (needs HTTPS + camera).
5. Full pass after GitHub Pages deploy at https://falpdf.com.
6. Redesign checks needing a real browser (jsdom has no layout engine):
   mobile-width (390px) horizontal overflow, hamburger menu tap, drag-and-
   drop of a real file into a dropzone, theme toggle visual check in dark
   mode, and the `404.html` clean-URL redirect live on GitHub Pages
   (`https://falpdf.com/merge-pdf` → PDF Merger page).

## Legal / AdSense-ready pages (2026-12-02)

- **Built:** 4 prerendered pages — `/privacy-policy/`, `/about-us/`,
  `/contact-us/`, `/terms-of-service/` — from the merge-pdf template, each
  with its own title/meta description/canonical/H1/plain-language content
  and JSON-LD (WebPage + BreadcrumbList). Footer "Company" column added to
  all 59 existing pages; `.footer-grid` widened to 6 columns.
- **Content rules followed:** honest only. Privacy states the true facts
  (in-browser processing, no personal data, localStorage keys named,
  no Analytics/AdSense yet). Contact uses only the real email
  `stickmanc534@gmail.com` and the real GitHub repo link — no fake form,
  phone, address or support team. No fake claims anywhere.
- **Routing:** `app.js` `LEGAL_PAGES` guard keeps the static legal content
  on direct loads; hash navigation still works. Tool pages verified
  unaffected (merge-pdf still renders its tool UI after init).
- **Wiring:** sitemap 59 -> 63 URLs (lastmod 2026-12-02), llms.txt Legal &
  info section added. No AdSense/Analytics code added.
- **Tests:** curl 200 for all 4 new URLs (+ /, /merge-pdf, sitemap,
  llms.txt, robots.txt, verification file); JSON-LD parses on all 4;
  jsdom 29 pass / 1 non-fail (homepage shows 61 `.card` elements = 6
  Popular + 55 in "All Tools (55)", 55 unique tools — pre-existing).
- **Still needs a real browser:** visual check of the 4 legal pages and
  the 6-column footer on desktop + mobile after the GitHub Pages deploy;
  then submit the updated sitemap in Search Console (it will be re-read)
  and request indexing for the 4 new URLs.

## P1 (2026-12-02) — per-tool SEO content + category pages (deploy-ready)
- **Per-tool content:** all 55 tool pages rewritten with unique intro,
  4–6 tool-specific how-to steps, formats/limits, 2–4 per-tool FAQs
  (180 unique FAQs, 0 duplicates), related tools by canonical URL.
  JSON-LD: SoftwareApplication + BreadcrumbList (3 levels) + FAQPage.
- **Category pages:** /pdf-tools, /image-tools, /ai-tools,
  /developer-tools, /productivity-tools, /local-ai-tools, /tools — all
  prerendered with own title/meta/canonical/H1/JSON-LD; wired via homepage
  category row, footer, and tool breadcrumbs. app.js CATEGORY_PAGES guard.
- **P0 leftovers fixed:** related links -> primaries; homepage ItemList
  -> primaries; gen-tool-pages.js rewritten as v2 (old one would have
  restored self-canonicals on secondaries).
- **Sitemap 60 -> 67 URLs**; llms.txt category section added.
- **Tests:** curl/raw-HTML 1407 checks 0 fail (all 67 URLs 200; intro/
  steps/FAQs present without JS; aliases byte-identical to primaries);
  jsdom 30 pass 0 fail (hydration, search/filter/dark/hamburger,
  category guards, tool pages, hash routes, word counter 6,
  percentage 20% of 150 = 30). Generator idempotent (identical md5 on
  re-run). Verification file untouched (md5 f267e4ddf89fa9477adde22162e4afb9).
- **Still needs a real browser:** visual check of category pages +
  footer on desktop/mobile after deploy; Search Console re-test of
  homepage + a category page; submit updated sitemap; request indexing
  for the 7 new pages (daily quota).

## Redesign v4 (2026-12-02) — iLovePDF master-prompt redesign (deploy-ready, not yet live)

- **Approved by Raja** ("theek hai") with NO Login/Sign up. Earlier order to
  remove 12 tools rescinded same day — all 55 tools stay, no removals.
- **Navbar (all 70 HTML pages):** MERGE PDF / SPLIT PDF / COMPRESS PDF links;
  CONVERT PDF dropdown (5 real convert tools); ALL PDF TOOLS dropdown
  (12 PDF tools); apps-grid icon (5 real categories + All Tools /tools).
  No Login/Sign up, no account modal. Hamburger + dropdowns work (click,
  hover, Esc, keyboard).
- **Homepage:** H1 "Every PDF Tool You Need in One Place"; subtitle "Free,
  fast and easy-to-use PDF tools. Merge, split, compress, convert, edit and
  manage your PDF files online."; 6 pills (All, PDF Tools, Image Tools,
  AI Tools, Developer Tools, Everyday Tools) filter the grid; 6-col desktop
  grid (1440px container), 3 tablet, 2 mobile; 55 tools + 6 Popular = 61
  cards; 7 FAQs + Why Choose/How It Works kept. index.html 98,514 bytes.
  JSON-LD ItemList still 55; only the mobile FAQ answer changed.
- **Tool pages:** minimal centred layout — big bold title, short grey
  description, one big red upload button ("Select PDF File" for PDF tools,
  matching wording per file type), "or drop files here" below; existing
  working interface unchanged after file selection; P1 SEO sections below.
- **Category pages (7)** restyled; **legal pages (4)** navbar only;
  **footer** 6-column structure kept, restyled minimal.
- **Sitemap stays 67 URLs**; llms.txt unchanged; verification file untouched
  (md5 f267e4ddf89fa9477adde22162e4afb9). No Drive/Dropbox buttons; no links
  to non-existent tools. No AdSense/Analytics added. No fake tools/stats.
- **Bug fixed during testing:** removing the account modal had also removed
  the `closeAllDropdowns()` helper the dropdown code calls — dropdown clicks
  threw ReferenceError. Re-added as a standalone function in app.js.
- **Tests (2026-12-02, local server):** curl/raw-HTML 208 pass 0 fail
  (all 67 sitemap URLs 200; hero + 55 cards + pills in raw HTML; no
  Login/Sign up in any nav; 0 fake-tool links; alias canonicals ->
  primaries); jsdom 58 pass 0 fail (pills All=55/PDF=12/Image=10/AI=8/
  Developer=10/Everyday=10; search "qr code" -> 2; dropdowns, hamburger,
  dark mode, dropzone button + hint, hash route, category counts, legal
  guard, word counter 6, percentage 20% of 150 = 30, JSON, Base64
  "Hello FalPDF" -> SGVsbG8gRmFsUERG); PDF merge in Node: 2 one-page PDFs
  -> valid 2-page PDF (589 bytes).
- **Deploy list (72 files):** all 70 HTML files + assets/css/style.css +
  assets/js/app.js. No deletions. 404.html + verification file untouched.
  AUDIT-REPORT.md is a working doc — do NOT deploy it.
- **Still needs a real browser after deploy:** visual check (390px mobile,
  1440px desktop, dark mode, dropdowns on touch), real file drag-and-drop,
  Search Console re-test of homepage + a category page, submit the 67-URL
  sitemap, request indexing for the 7 category pages (daily quota).
