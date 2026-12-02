# FalPDF — falpdf.com

Free daily-use tools website. **55 tools (50 core + 5 local AI features)**, all running
entirely in the visitor's browser. No hosting cost, no API keys, no signup,
no build step. Static files only — ready for GitHub Pages.

- Live: https://falpdf.com
- Founder Story: https://falpdf.com/founder — the story behind FalPDF and its founder, Raja Umar Ahmed. Footer: © 2026 RUAStudios. All rights reserved. FalPDF — A product by RUAStudios.
- Privacy: your files never leave your browser. Every tool says so on screen.

## P0 SEO (2026-12-02) — prerendered homepage + alias canonical fix

**P0-1 — Homepage prerendered (audit C1).** `index.html` used to have an
empty `<main id="app">` — hero, H1, tool grid, FAQ were all JS-injected.
Now the homepage ships static HTML: H1 "Everything You Need to Work With
PDFs.", search box, filter pills, all 55 tool cards + 6 Popular cards (61
cards, each with its real icon SVG, title, description and clean-URL link),
Why Choose, How It Works, all 7 FAQs as static text, CTA band. Built by
`/tmp/gen-homepage.js` (build-time only, NOT deployed) which calls the REAL
`homeHTML()` from `assets/js/app.js` (exposed as `window.FALPDF.homeHTML`)
with the REAL registry + icons, so static content can never drift from what
the app renders; static card links use clean canonical URLs. `index.html`
grew 26,196 → 95,156 bytes. Head (title/meta/canonical/JSON-LD) untouched.
On load, `route()` hydrates the static markup (binds events) instead of
replacing it — once per page load — and `bindHome()` refreshes the Recently
used section from localStorage, so search, filters, dark mode, hamburger,
tool routing and recently-used all work exactly as before.

**P0-2 — Alias duplicates fixed (audit C2).** Canonical per pair:
`/merge-pdf`, `/split-pdf`, `/compress-pdf` are PRIMARY (short, memorable,
already requested for indexing). `/pdf-merger`, `/pdf-splitter`,
`/pdf-compressor` are SECONDARY: they still open the tool for users, but
their canonical + og:url + JSON-LD URLs now point at the primary (the 3
secondary files are now byte-identical to their primaries). Sitemap dropped
the 3 secondaries: 63 → **60 URLs** (home + 52 canonical tools + 3
primaries + 4 legal). `llms.txt` links point at primaries and notes the
alternates. Hash routes (`#/pdf-merger` etc.) and `404.html` still work.
NOTE: `/tmp/gen-tool-pages.js` predates this decision — it would regenerate
the secondaries with self-referencing canonicals and its sitemap cross-check
expects 55 tool URLs in the sitemap. Do NOT re-run it without updating its
canonical logic first. Minor known leftover: related-tool links on tool
pages still point at the secondary slugs for the 3 tools; the canonical
consolidates them (P1 cleanup).

## Redesign — v4 iLovePDF master-prompt redesign (2026-12-02, deploy-ready, not yet live)

Raja approved the design preview ("theek hai") with one change: **no Login
and no Sign up anywhere** — there is no account system at all. An earlier
order to remove 12 tools was rescinded by Raja the same day ("Do not remove
any existing working tools"), so **all 55 tools stay**. This redesign
supersedes v3's nav, hero, grid and tool-page layout; v3's brand, icons,
P0 prerender and P1 SEO content are preserved.

- **Navbar (all 70 HTML pages):** white, compact. Red-F logo left; links
  MERGE PDF (/merge-pdf), SPLIT PDF (/split-pdf), COMPRESS PDF (/compress-pdf);
  CONVERT PDF dropdown (5 real convert tools: pdf-to-jpg, jpg-to-pdf,
  pdf-to-text, document-converter, screenshot-to-pdf); ALL PDF TOOLS
  dropdown (the 12 PDF tools); apps-grid icon (3x3 dots) with the 5 real
  categories + All Tools (/tools). No Login/Sign up, no account modal, no
  fake auth. Working hamburger on mobile; dropdowns open on click/hover and
  close on outside-click/Esc; keyboard accessible.
- **Homepage:** centred hero, H1 exactly "Every PDF Tool You Need in One
  Place", subtitle exactly "Free, fast and easy-to-use PDF tools. Merge,
  split, compress, convert, edit and manage your PDF files online." Category
  pills (All, PDF Tools, Image Tools, AI Tools, Developer Tools, Everyday
  Tools — no Local AI pill; Local AI tools show under All and on
  /local-ai-tools) filter the grid with working JS. Grid: 6 columns on large
  desktop (1440px container), 3 tablet, 2 mobile; white cards, light border,
  8px radius, 64px icons, subtle hover lift. All 55 tools + 6 Popular cards
  (61 cards). 7 FAQs + Why Choose/How It Works kept below the grid.
  Homepage re-prerendered via `/tmp/redesign/r5-homepage.js` (build-time
  only, NOT deployed); `index.html` now 98,514 bytes. Head title/meta/
  canonical/JSON-LD (WebSite + WebApplication + FAQPage + ItemList of 55)
  unchanged except the mobile FAQ answer ("grid becomes two columns").
- **Tool pages (all 55 canonical + 3 aliases):** same minimal layout —
  same navbar, big centred bold title, short centred grey description, one
  big red rounded upload button ("Select PDF File" for PDF tools; "Select
  Image"/"Select File" wording matching each tool's real file type), "or
  drop files here" below. No extra cards/banners above the fold. After a
  file is chosen the existing working interface appears unchanged (file
  chips, settings, red process button, success/download). P1 SEO sections
  stay below the tool area. Non-file tools (calculators, JSON, etc.) keep
  their working UI — they have no file input by nature.
- **Category pages (7):** restyled to the new design (same navbar,
  hero-style heading, new card grid). /local-ai-tools kept (5 tools).
- **Legal pages (4):** navbar restyled only; content unchanged.
- **Footer:** 6-column link-rich structure kept (category columns +
  Company column with the 4 legal links), restyled clean/minimal.
- **Styling:** brand red #E5322D, white, dark charcoal text, very light
  grey backgrounds/borders. No purple/blue/random colours. Dark-mode toggle
  still works. Responsive: no overflow at 390px, 44px touch targets,
  full-width primary buttons on tool pages. No Drive/Dropbox buttons; no
  links to non-existent tools (pdf-to-word, protect-pdf, unlock-pdf,
  edit-pdf, rotate-pdf standalone, word-to-pdf, pdf-to-excel,
  pdf-to-powerpoint) anywhere.
- **Sitemap stays 67 URLs** (home + 55 tools + 7 category/all-tools +
  4 legal); llms.txt unchanged. Verification file untouched
  (md5 f267e4ddf89fa9477adde22162e4afb9). No AdSense/Analytics added.
  No tools removed, no fake tools/reviews/stats added.
- **Tests (local HTTP server, 2026-12-02):** curl/raw-HTML 208 checks
  0 fail (all 67 sitemap URLs 200; hero H1/subtitle + 55 cards + pills in
  raw HTML; no Login/Sign up in any nav; 0 fake-tool links; aliases
  canonical → primaries; privacy page own content); jsdom 58 pass 0 fail
  (55 cards, pills All=55/PDF=12/Image=10/AI=8/Developer=10/Everyday=10,
  search "qr code" → 2, dropdowns open/close, hamburger, dark mode,
  dropzone button + drop hint, hash route #/pdf-splitter, category counts,
  legal guard, word counter 6, percentage 20% of 150 = 30, JSON format,
  Base64 "Hello FalPDF" → SGVsbG8gRmFsUERG); PDF merge in Node (pdf-lib):
  2 one-page PDFs → valid 2-page PDF. One real bug found and fixed during
  testing: the account-modal removal had also removed the `closeAllDropdowns`
  helper the dropdown code calls — re-added as a standalone function in
  `assets/js/app.js`; all dropdown tests pass after the fix.
- **Deploy list (72 files):** all 70 HTML files (index.html + 55 tool
  pages + 3 aliases + 7 category pages + 4 legal pages) + assets/css/
  style.css + assets/js/app.js. No deletions. 404.html and the Google
  verification file are NOT in the list (untouched). AUDIT-REPORT.md is a
  working doc — do NOT deploy it.

## Design — v3 iLovePDF-style redesign (2026-12-02)

One brand colour: red `#E5322D` (from the new red F logo). Background pale
lavender-grey `#F8F8FA`, white cards, text `#171725` / `#737386`, Inter +
Plus Jakarta Sans. Light mode primary, dark mode re-toned for red contrast.
Sticky full-width navbar (logo, Home / All Tools / Features / How It Works,
theme toggle, search icon — no Log in / Sign Up buttons anywhere; there is no
account system). Centred hero "Everything You Need to Work With PDFs." with
one supporting line and one search box below it — no competing CTA buttons,
the tool cards are the action. Filter pills sit directly under the hero
(All / PDF / Image / AI / Developer / Personal / Local AI, then PDF
sub-filters Organize / Optimize / Convert to / Convert from / Edit /
Security). Tool grid is 5 columns on wide desktop (1440px container),
4 at ~1024px, 3 at ~900px, 2 at ~640px, 1 at ~390px; white cards, thin grey
border, one big (68px) filled pictogram per tool (55 unique icons in
`assets/js/icons.js` — pale document behind + saturated tile in front +
bold white symbol, drawn from the tool's verb). Hover is restrained: lift +
darker border + soft shadow. Tool pages share one template: breadcrumb,
title, large red "Select PDF files" pill + whole-card drag-and-drop, file
chips with sizes, settings only after a file is chosen, red process button,
indeterminate progress while processing, success + "Start over", related
tools. PDF Compressor has three quality levels (Recommended / Smaller file /
Maximum quality) wired to pdf-lib save options, with an honest note that
in-browser compression mainly removes overhead. Recently Used has an empty
state ("No tools used yet — try PDF Merger"). Footer lists all 55 tools by
category. All 55 tools, 55 everywhere — title, hero, footer and meta all say
55, never 50.

**Responsive:** desktop uses the full screen width (1440px container, no
narrow centred column); mobile (390px) is 1 column with a working hamburger
menu, horizontally scrollable filter pills, full-width primary buttons and
44px touch targets; tablet is 3 columns. `prefers-reduced-motion` respected.

**SEO + AEO:** canonical `https://falpdf.com/`, meta description, Open
Graph + Twitter cards (red logo image), theme-color, robots meta, JSON-LD
(WebSite + WebApplication + FAQPage matching the visible FAQ + ItemList of
all 55 tools), `sitemap.xml` with 59 real clean URLs, `robots.txt` pointing
at the sitemap, and `llms.txt` (plain-text tool list for AI engines). No
ranking is guaranteed anywhere on the site, and no fake claims (no "best",
no "#1", no fake reviews) are used.

**SEO — prerendered tool pages (2026-12-02):** Google Search Console
rejected `/merge-pdf` because the hash-routed SPA returned HTTP 404 for
clean URLs. Fixed: every clean URL is now a real static page —
`/<slug>/index.html` for all 55 tools plus the 3 aliases (58 pages),
generated by `/tmp/gen-tool-pages.js` from the real tool registry and
icons, so pages cannot drift from the real tools. Each page has
tool-specific title, meta description, canonical, H1, description,
how-to steps, related tools and JSON-LD (SoftwareApplication +
BreadcrumbList), and loads the same app, which opens that tool via
path-based routing in `app.js` (hash routing `#/slug` still works).
All asset references are root-absolute (`/assets/...`). Verified locally:
all 59 sitemap URLs return 200, every page carries its own title/H1/
canonical/JSON-LD, jsdom 24/24. After redeploy: re-test `/merge-pdf` in
Search Console and request indexing again.

**Large files:** no artificial size cap. PDF tools read files with
`arrayBuffer()` and show a "Merging…" / processing status; any file over
200 MB shows an honest warning before processing ("may be slow or fail on a
low-memory device"). Image Compressor downscales in steps above ~50
megapixels and says so in the result. Local AI model downloads (100–500 MB)
are labelled before they start. Everything stays in the browser.

**Logo (new, red):** `assets/img/logo.png` and `logo-red.png` are the official
red F logo (1080x1080, red `#FF0000` background, white bold F). Derivatives
made from it: `logo-mark.png` (256x256), `logo-mark-512.png`,
`apple-touch-icon.png` (180x180), `favicon-32.png`, `favicon-48.png`,
`favicon.ico` (16/32/48) — used in navbar, footer, CTA, tool pages (small
side mark) and favicon. The old purple logo files are gone from the site;
no purple gradient remains in buttons or hero.

**Not added (on purpose):** Protect PDF, Unlock PDF, PDF to Word and
Word to PDF do not exist in this project, so no fake cards or pages were
created for them. The Security &amp; Protection filter shows an honest
"not available in this version" empty state. Clean-URL aliases exist only
for real tools: `/merge-pdf`, `/split-pdf`, `/compress-pdf` are real
prerendered pages (see "SEO — prerendered tool pages" below); `404.html`
is only the fallback for truly unknown paths.

## What's inside

| Category | Tools |
|---|---|
| AI & Productivity | 8 — prompt generator, prompt organizer, prompt formatter, Markdown editor, text summarizer, text rewriter, text translator, AI response formatter |
| PDF & Document | 12 — merger, splitter, compressor, PDF to JPG, JPG to PDF, page organizer, PDF to text, page numbering, watermark, word counter, text diff, document converter |
| Image & Design | 10 — compressor, resizer, cropper, background remover, format converter, image to WebP, WebP to PNG, screenshot to PDF, colour picker, social media resizer |
| Developer & Internet | 10 — JSON formatter/validator, Base64, URL codec, QR generator/scanner, password generator, UUID generator, HTML previewer, colour converter |
| Personal Utilities | 10 — age, percentage, discount, EMI, unit converter, date difference, time-zone converter, Pomodoro timer, text case converter, typing speed tester |
| Local AI Features | 5 — local AI chat, audio to text, speech to text, image to text (OCR), AI image description |

Full per-tool status (working / partial / lazy-model) is in
[TOOLS-STATUS.md](TOOLS-STATUS.md).

## Project structure

```
index.html                  # SPA shell: navbar, footer, toast root, fonts, theme init, JSON-LD
<slug>/index.html           # 58 prerendered tool pages (55 tools + 3 aliases) — real 200s, see "SEO — prerendered tool pages"
404.html                    # GitHub Pages fallback for truly unknown paths (noindex)
CNAME                       # contains exactly: falpdf.com
.nojekyll                   # tells GitHub Pages not to run Jekyll
google19427044bf261ac5.html # Google Search Console verification — DO NOT delete or change
robots.txt / sitemap.xml    # SEO (59 real clean URLs: home + 55 tools + 3 aliases)
llms.txt                    # AEO: plain-text tool list for AI engines
assets/css/style.css        # full design system (light + dark, responsive)
assets/img/logo.png         # official red F logo (44 KB), also og:image source is logo-mark-512.png
assets/img/logo-mark.png    # cropped 256px navbar/footer/CTA mark (+512, favicons, apple-touch)
assets/js/icons.js          # 55 unique filled pictograms, one per tool (64x64 SVG set)
assets/js/app.js            # router, registry, theme, search, filters, tool pages, dropzones (window.FALPDF)
assets/js/tools/ai.js       # 8 AI & Productivity tools
assets/js/tools/pdf.js      # 12 PDF & Document tools
assets/js/tools/image.js    # 10 Image & Design tools
assets/js/tools/dev.js      # 10 Developer & Internet tools
assets/js/tools/personal.js # 10 Personal Utilities
assets/js/tools/ai-features.js  # 5 Local AI Features
```

## Preview locally (no install needed)

```bash
cd falpdf
python3 -m http.server 8000
# open http://localhost:8000/ in a browser
```

## Deploy — GitHub Pages (free) + falpdf.com

Live since 2 Dec 2026 at https://falpdf.com (repo
https://github.com/falpdf-tools/falpdf, account `falpdf-tools`). To redeploy
after a redesign, upload the whole project folder (85 files, including
hidden files `CNAME`, `.nojekyll` and `404.html`, the 58 prerendered
tool-page folders, `google19427044bf261ac5.html`, plus `assets/img/`) to
the repo's `main` branch — GitHub Pages rebuilds automatically.

### 1. GitHub account (already done)

- Username is **`falpdf-tools`** — the name `falpdf` was already taken.
- The account is registered with email stickmanc534@gmail.com.

### 2. Create the repository

- On GitHub: **+ > New repository**. Name: **`falpdf`**. Public. No README
  needed (one is already in this project).
- Upload **all files in this folder** (including hidden files `CNAME` and
  `.nojekyll`): either via the web (**Add file > Upload files**) or with git:

```bash
cd falpdf
git init
git add .
git commit -m "FalPDF: 55 tools"
git branch -M main
git remote add origin https://github.com/falpdf-tools/falpdf.git
git push -u origin main
```

### 3. Turn on GitHub Pages

- Repo **Settings > Pages**.
- **Build and deployment > Source: Deploy from a branch**, Branch: **main**,
  folder **/ (root)**. Save.
- **Custom domain:** enter **`falpdf.com`**, Save. GitHub will check DNS.
- Once the DNS check passes, tick **Enforce HTTPS**.

### 4. Point the domain to GitHub (DNS, at the domain registrar)

Log in to the registrar where **falpdf.com** is registered. Important: the
domain was registered under a **different email** from the YouTube/GitHub
email (stickmanc534@gmail.com) — use the registrar account/email the domain
was bought with.

In the domain's DNS settings, remove any old `A` / `CNAME` records for `@`
and `www` that would conflict, then add:

| Type | Host/Name | Value |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | `falpdf-tools.github.io` |

These 4 A-record IPs are the ones GitHub Pages publishes — if GitHub's
Pages settings page shows different ones, use the ones it shows.

- DNS can take minutes to 24 hours. Then check **https://falpdf.com** —
  the site should load with a lock icon (HTTPS).

## Earning from it (later, not set up yet)

- **Google AdSense:** `index.html` has a commented-out AdSense placeholder.
  Do **not** invent an AdSense ID — add your real `ca-pub-...` ID only after
  you have an approved AdSense account, then uncomment the block.
- The site is built to earn via display ads + affiliate links once it has
  traffic. There is no guarantee of income; traffic comes from Google ranking
  the tools (SEO files are included: sitemap, robots.txt, meta tags).

## Notes / limits (honest)

- Tools that need a library (pdf-lib, pdf.js, Tesseract, Transformers.js)
  load it from a CDN when you open that tool. Offline, they show an honest
  error instead of pretending to work.
- Heavy local-AI models download on first use only (100–500 MB) and need a
  modern device; every such tool has a working non-model fallback.
- See [TOOLS-STATUS.md](TOOLS-STATUS.md) for exactly what is full, partial,
  or fallback.

## Legal / AdSense-ready pages (2026-12-02)

Four real prerendered pages, built from the same tool-page template (same
shell, red brand, navbar/footer, root-absolute assets), so each clean URL
returns HTTP 200 on GitHub Pages:

- `/privacy-policy/` — Privacy Policy: no personal data collected, files
  never leave the visitor's browser, localStorage keys named exactly
  (`falpdf-theme`, `falpdf-recent`, `falpdf_prompts`), CDN libraries and
  first-use AI model downloads disclosed, no Google Analytics and no AdSense
  yet (policy says it will be updated if that changes).
- `/about-us/` — About Us: 55 free tools, everything in-browser, an
  independent project run by its owner (no invented company/team/address).
- `/contact-us/` — Contact Us: email `stickmanc534@gmail.com` (mailto) and
  the GitHub repo link. No contact form (no backend), no phone/address.
- `/terms-of-service/` — Terms of Service: free, as-is, users responsible
  for their own files, no unlawful use, no availability guarantee.

Wiring: a "Company" footer column (About / Contact / Privacy / Terms) was
added to all 59 existing pages (homepage + 58 tool pages) and the
`.footer-grid` was widened to 6 columns. Sitemap is now 63 URLs (59 + 4),
llms.txt has a Legal & info section. `app.js` gained a `LEGAL_PAGES` guard
so the router keeps the prerendered legal content instead of replacing
`#app` with the homepage. No AdSense code and no Google Analytics were
added (no IDs exist — do not invent them). `google19427044bf261ac5.html`
was not touched. Generator: `/tmp/add-legal-pages.js` (build-time only).

## P1 SEO — per-tool content + category pages (2026-12-02, deploy-ready, not yet live)

- **Per-tool SEO content (all 55 tools):** every prerendered tool page now has a
  unique intro paragraph, 4–6 tool-specific "How to use" steps, a "Formats and
  limits" section and 2–4 per-tool FAQs (180 unique FAQs total, 0 duplicates
  across tools), plus 3–5 related tools linked by canonical URL. Content was
  written from each tool's actual code — honest limits are stated (e.g. PDF
  Compressor only re-saves via pdf-lib; Summarizer/Rewriter are rule-based;
  Translator is English-input MyMemory with an Urdu word-list fallback; local
  AI tools download 100–500 MB models on first use with labelled fallbacks).
  JSON-LD on tool pages is now SoftwareApplication + BreadcrumbList (Home /
  Category / Tool) + FAQPage matching the visible FAQs.
- **P0 leftovers fixed:** related-tool links repointed to canonical primaries
  (/merge-pdf, /split-pdf, /compress-pdf — no secondary-slug hrefs remain
  anywhere in the generated pages); homepage head ItemList JSON-LD now lists
  the primaries; `/tmp/gen-tool-pages.js` was rewritten as v2 (the old one
  predated P0-2 and would have restored self-canonicals on re-run).
- **Real category pages (7, new):** /pdf-tools (12), /image-tools (10),
  /ai-tools (8), /developer-tools (10), /productivity-tools (10),
  /local-ai-tools (5), and /tools (all 55 grouped by category). Each has its
  own title/meta/canonical/H1/intro/tool grid and WebPage + BreadcrumbList +
  ItemList JSON-LD. Wired in via the homepage "Browse by category" row, footer
  headings (PDF/Image/Everyday) + a footer "Browse by category" line, and
  tool-page breadcrumbs (now clean URLs, not #/category/...). `app.js` gained a
  `CATEGORY_PAGES` guard (same pattern as `LEGAL_PAGES`) so direct loads keep
  the static category content; hash routes (#/category/...) still work.
- **Sitemap 60 -> 67 URLs** (home + 55 canonical tools + 7 category/all-tools
  + 4 legal); llms.txt gained a "Browse by category" section.
- **Tests:** 1407 curl/raw-HTML checks 0 fail (all 67 sitemap URLs 200, every
  tool page's intro/steps/FAQs in raw HTML without JS, alias pages
  byte-identical to primaries, category pages correct); 30 jsdom checks 0 fail
  (homepage hydration/search/filter/dark mode/hamburger, category guards,
  tool pages, hash routes, word counter 6, percentage 20% of 150 = 30).
  Generators: `/tmp/gen-tool-pages.js` (v2, idempotent — re-run produces
  identical files), content data `/tmp/tool-seo-content.json` (merged from
  `/tmp/tool-seo-{pdf,image-dev,ai-personal}.json`).
- **Still needs a real-browser/Search Console check after redeploy:** re-test
  the homepage + one category page in Search Console URL Inspection; submit
  the updated sitemap (67 URLs) so the 7 new pages are discovered; request
  indexing for the 7 category pages within the daily quota.
