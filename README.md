# FalPDF — falpdf.com

Free daily-use tools website. **50 core tools + 5 local AI features**, all running
entirely in the visitor's browser. No hosting cost, no API keys, no signup,
no build step. Static files only — ready for GitHub Pages.

- Live: https://falpdf.com
- Privacy: your files never leave your browser. Every tool says so on screen.

## Design (premium redesign, 2026-12-02)

Violet SaaS design system — backgrounds `#FAFAFC` / `#FFFFFF`, brand violet
`#7057F5` blended with the official logo's violet→blue→cyan gradient
(`#8B5CF6`, `#2563EB`, `#38BDF8`), text `#171725` / `#737386`, Inter +
Plus Jakarta Sans. Light mode is primary, dark mode via a persisted theme
toggle. Sticky navbar, hero, popular + full tool directory with live search
and category/PDF-subcategory filters, How It Works, FAQ, footer, and a
dedicated page per tool (breadcrumb, illustration, drag-and-drop upload zone,
related tools, recently-used tools). Login / Sign Up buttons are honest —
there is no account system, so they explain that no account is needed.

**Logo:** Raja's official logo is `assets/img/logo.png` (1536×1024, 1.6 MB —
kept as the source and as the `og:image`; it is NOT loaded on the page).
Derivatives cropped from its centre square: `logo-mark.png` (256×256,
navbar/footer/CTA/modal, 95 KB), `logo-mark-512.png` (512×512),
`apple-touch-icon.png` (180×180), `favicon-32.png`, `favicon-48.png`,
`favicon.ico` (16/32/48). The mark keeps its dark background as a rounded
app-icon tile — the full landscape image is never stretched into a small slot.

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
index.html                  # SPA shell: navbar, footer, auth modal, toast root, fonts, theme init
404.html                    # GitHub Pages fallback: clean URLs (/merge-pdf) → hash routes
CNAME                       # contains exactly: falpdf.com
.nojekyll                   # tells GitHub Pages not to run Jekyll
robots.txt / sitemap.xml    # SEO (59 URLs: home + 55 hash routes + 3 clean aliases)
assets/css/style.css        # full design system (light + dark, responsive)
assets/img/logo.png         # official logo, source + og:image (1.6 MB, not page-loaded)
assets/img/logo-mark.png    # cropped 256px navbar/footer/CTA mark (+512, favicons, apple-touch)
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
git commit -m "FalPDF: 50 tools + 5 local AI features"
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
