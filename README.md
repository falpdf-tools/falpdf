# FalPDF — falpdf.com

Free daily-use tools website. **55 tools (50 core + 5 local AI features)**, all running
entirely in the visitor's browser. No hosting cost, no API keys, no signup,
no build step. Static files only — ready for GitHub Pages.

- Live: https://falpdf.com
- Privacy: your files never leave your browser. Every tool says so on screen.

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
for real tools: `/merge-pdf` → `#/pdf-merger`, `/split-pdf` →
`#/pdf-splitter`, `/compress-pdf` → `#/pdf-compressor` (plus `404.html`,
which redirects any clean tool URL to its hash route).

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
404.html                    # GitHub Pages fallback: clean URLs (/merge-pdf) → hash routes
CNAME                       # contains exactly: falpdf.com
.nojekyll                   # tells GitHub Pages not to run Jekyll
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
after a redesign, upload the whole project folder (including hidden files
`CNAME`, `.nojekyll` and `404.html`, plus `assets/img/`) to the repo's
`main` branch — GitHub Pages rebuilds automatically.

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
