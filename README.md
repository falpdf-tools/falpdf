# FalPDF — falpdf.com

Free daily-use tools website. **50 core tools + 5 local AI features**, all running
entirely in the visitor's browser. No hosting cost, no API keys, no signup,
no build step. Static files only — ready for GitHub Pages.

- Live (after deploy): https://falpdf.com
- Privacy: your files never leave your browser. Every tool says so on screen.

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
index.html                  # SPA shell, loads all tool files
CNAME                       # contains exactly: falpdf.com
.nojekyll                   # tells GitHub Pages not to run Jekyll
robots.txt / sitemap.xml    # SEO (56 URLs: home + 55 tools)
assets/css/style.css
assets/js/app.js            # router, search, registry (window.FALPDF)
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

Raja does **not** have a GitHub account yet — step 1 is creating one.

### 1. Create a free GitHub account

- Go to https://github.com/signup and create a free account.
- Username is **`falpdf-tools`** — the name `falpdf` was already taken, so
  `falpdf-tools` was chosen instead. (The custom domain is what visitors
  will see, so the username does not affect the site address.)
- The account is registered with email stickmanc534@gmail.com. GitHub sends
  an 8-digit verification code to that email — enter it to finish signup
  before pushing any code.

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
