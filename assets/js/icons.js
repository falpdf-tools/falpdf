// FalPDF — unique icon set (v2, iLovePDF-style)
// One large flat pictogram per tool, 55 unique designs. White line art on a
// solid job-colour tile (see .tool-ico in style.css). Colour codes the JOB,
// not just the category. Never reuse an icon for two tools.
// Format: window.FALPDF_ICONS[slug] = { bg: '#hex', svg: '<inner svg markup>' }
// The svg is drawn inside <svg viewBox="0 0 24 24" fill="none" stroke="#fff"
// stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">.
window.FALPDF_ICONS = {
  // ---- PDF & Document (12) ----
  'pdf-merger': { bg: '#E5322D', svg: '<path d="M3 5h7v14H3zM14 5h7v14h-7z"/><path d="M10 12h4M12 10v4"/>' },
  'pdf-splitter': { bg: '#F97316', svg: '<path d="M5 4h14v16H5z"/><path d="M12 4v16"/><path d="M8 9l-2 3 2 3M16 9l2 3-2 3"/>' },
  'pdf-compressor': { bg: '#16A34A', svg: '<path d="M6 3h9l3 3v15H6z"/><path d="M12 8v6M9 11l3-3 3 3M9 17l3 3 3-3" opacity=".0"/><path d="M9 7h6M12 12v5M9.5 14.5L12 17l2.5-2.5"/>' },
  'pdf-to-jpg': { bg: '#2563EB', svg: '<path d="M4 4h9l3 3v13H4z"/><path d="M13 4v3h3"/><path d="M16 17l3-3 3 3M19 14v5"/>' },
  'jpg-to-pdf': { bg: '#7C3AED', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l4.5-4.5 3 3L16 11l4 4"/><path d="M12 20v-4"/>' },
  'pdf-page-organizer': { bg: '#0D9488', svg: '<rect x="5" y="3" width="12" height="16" rx="2"/><rect x="8" y="7" width="12" height="14" rx="2" fill="#0D9488" stroke="#fff"/><path d="M20 10v4M18.5 11.5L20 10l1.5 1.5M18.5 18.5L20 20l1.5-1.5"/>' },
  'pdf-to-text': { bg: '#475569', svg: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 8h6M9 12h6M9 16h4"/><path d="M17 17h4"/>' },
  'pdf-page-numbering': { bg: '#4F46E5', svg: '<path d="M6 3h9l3 3v15H6z"/><circle cx="10" cy="10" r="2.2"/><path d="M10 8.6v1.2l-.8.8h1.6"/><circle cx="14.5" cy="16.5" r="2.2"/><path d="M14.5 15.2v2.6"/>' },
  'pdf-watermark': { bg: '#D97706', svg: '<path d="M6 3h9l3 3v15H6z"/><path d="M8 8l8 8M16 8l-8 8" stroke-width="2.4"/>' },
  'word-counter': { bg: '#0E7490', svg: '<path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h5"/><text x="12" y="19" text-anchor="middle" font-size="5" fill="#fff" stroke="none" font-weight="700">123</text>' },
  'text-diff-checker': { bg: '#DB2777', svg: '<path d="M3 5h7v14H3zM14 5h7v14h-7z"/><path d="M6.5 9h1M6.5 12h1M17.5 9h-1M17.5 15h-1"/><path d="M11 12h2"/>' },
  'document-converter': { bg: '#0891B2', svg: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 12a3 3 0 0 1 3-3h3M15 12a3 3 0 0 1-3 3H9"/><path d="M18 7.5L15 9l3 1.5M6 16.5L9 15l-3-1.5"/>' },
  // ---- Image & Design (10) ----
  'image-compressor': { bg: '#16A34A', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l4.5-4.5 3 3L16 11l4 4"/><path d="M12 6v4M10 8l2 2 2-2"/>' },
  'image-resizer': { bg: '#2563EB', svg: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 9h6v6M21 9l-6 6"/><path d="M15 15h6"/>' },
  'image-cropper': { bg: '#EA580C', svg: '<path d="M7 2v20M2 7h20"/><rect x="8" y="8" width="10" height="10" rx="1"/><path d="M18 18l3 3"/>' },
  'background-remover': { bg: '#C026D3', svg: '<circle cx="12" cy="12" r="8.5"/><path d="M8 8h8M8 12h8M8 16h5"/><path d="M17 17l4 4M21 17l-4 4" stroke-width="2.2"/>' },
  'image-format-converter': { bg: '#0D9488', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 12h4M15 12h2"/><path d="M11 9.5L13 12l-2 2.5"/>' },
  'image-to-webp': { bg: '#65A30D', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9l2.5 6L12 9l2.5 6L17 9"/>' },
  'webp-to-png': { bg: '#0284C7', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9h3a2 2 0 0 1 0 4H7"/><path d="M14 9v6M14 12h3"/>' },
  'screenshot-to-pdf': { bg: '#DC2626', svg: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M9 21h6M12 17v4"/><circle cx="18" cy="8" r="2.2"/><path d="M16.5 6.5L18 8l-1.5 1.5"/>' },
  'image-color-picker': { bg: '#7C2D12', svg: '<path d="M18 3l3 3-9.5 9.5a2.1 2.1 0 0 1-3 0l0 0a2.1 2.1 0 0 1 0-3z"/><path d="M14 6l3 3M6 15l-2 5 5-2"/>' },
  'social-media-image-resizer': { bg: '#6D28D9', svg: '<rect x="2" y="8" width="6" height="6" rx="1"/><rect x="10" y="5" width="8" height="8" rx="1"/><rect x="20" y="3" width="2" height="2"/><path d="M14 16h6v5H14z"/>' },
  // ---- AI & Productivity (8) ----
  'ai-prompt-generator': { bg: '#E5322D', svg: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>' },
  'prompt-organizer': { bg: '#B45309', svg: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 12h8M8 15.5h5"/>' },
  'prompt-formatter': { bg: '#1D4ED8', svg: '<path d="M4 6h16M4 10h16M4 14h10"/><path d="M18 14l2 2-2 2M14 18h6"/>' },
  'markdown-editor': { bg: '#334155', svg: '<path d="M4 5h16v14H4z"/><path d="M8 9v6M8 12l2.5-3L13 15M8 12l-2-3"/><path d="M15 10h4"/>' },
  'text-summarizer': { bg: '#0F766E', svg: '<path d="M4 5h16M4 9h16M4 13h16"/><path d="M4 19h7M15 19h5"/><path d="M12 16.5v5M9.5 19h5"/>' },
  'text-rewriter': { bg: '#BE185D', svg: '<path d="M17 3l4 4L9 19H5v-4z"/><path d="M14 6l4 4M5 19l2-2"/>' },
  'text-translator': { bg: '#0369A1', svg: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5z"/>' },
  'ai-response-formatter': { bg: '#4D7C0F', svg: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/><path d="M8 12h8M8 15.5h5"/><path d="M17 8.5l1.2 1.2L20.5 7"/>' },
  // ---- Developer & Internet (10) ----
  'json-formatter': { bg: '#111827', svg: '<path d="M9 4C6.5 4 5 5.8 5 8v1.5c0 .9.6 1.6 1.4 1.8C5.6 11.5 5 12.2 5 13.1V15c0 2.2 1.5 4 4 4M15 4c2.5 0 4 1.8 4 4v1.5c0 .9-.6 1.6-1.4 1.8.8.2 1.4.9 1.4 1.8V15c0 2.2-1.5 4-4 4"/>' },
  'json-validator': { bg: '#15803D', svg: '<path d="M9 4C6.5 4 5 5.8 5 8v1.5c0 .9.6 1.6 1.4 1.8C5.6 11.5 5 12.2 5 13.1V15c0 2.2 1.5 4 4 4"/><path d="M14 12l2 2 4-4.5"/>' },
  'base64-encoder-decoder': { bg: '#7C3AED', svg: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11 6.6M14 10a4.5 4.5 0 0 0-6.4 0L5 12.6a4.5 4.5 0 0 0 6.4 6.4L13 17.4"/>' },
  'url-encoder-decoder': { bg: '#0891B2', svg: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11 6.6"/><circle cx="12" cy="12" r="3.2"/><path d="M11 11h2M11 13h2"/>' },
  'qr-code-generator': { bg: '#111827', svg: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h2.5v2.5H14zM21 14v2.5h-2.5M14 21v-2.5M18.5 18.5h2.5v2.5"/>' },
  'qr-code-scanner': { bg: '#0E7490', svg: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M4 12h16"/><rect x="9" y="9" width="6" height="6" rx="1"/>' },
  'password-generator': { bg: '#B91C1C', svg: '<circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5L20 3M16 7l3 3M13.5 9.5L16 12"/>' },
  'uuid-generator': { bg: '#4338CA', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M18 10h.01M7 14h5"/>' },
  'html-previewer': { bg: '#C2410C', svg: '<path d="M8 6l-5 6 5 6M16 6l5 6-5 6"/><path d="M13 4l-2 16"/>' },
  'color-picker-hex-converter': { bg: '#DB2777', svg: '<path d="M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3z"/><path d="M9.5 13.5a2.5 2.5 0 0 0 2.5 2.5"/>' },
  // ---- Personal Utilities (10) ----
  'age-calculator': { bg: '#DC2626', svg: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M12 13v4M10 15h4"/>' },
  'percentage-calculator': { bg: '#2563EB', svg: '<circle cx="12" cy="12" r="8.5"/><path d="M18.5 5.5L5.5 18.5"/><circle cx="8" cy="8" r="1.6"/><circle cx="16" cy="16" r="1.6"/>' },
  'discount-calculator': { bg: '#059669', svg: '<path d="M3 9V5a2 2 0 0 1 2-2h4l10 10-6 6z"/><circle cx="8" cy="8" r="1.6"/><path d="M17 7l-8 8"/>' },
  'emi-calculator': { bg: '#0F766E', svg: '<path d="M3 10l9-6 9 6M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18"/><path d="M9 15h6"/>' },
  'unit-converter': { bg: '#7C3AED', svg: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M8 16l1.5 1.5M11 13l1.5 1.5M14 10l1.5 1.5"/>' },
  'date-difference-calculator': { bg: '#4F46E5', svg: '<rect x="2" y="5" width="9" height="9" rx="2"/><rect x="13" y="10" width="9" height="9" rx="2"/><path d="M11 9l2 3 3-4"/>' },
  'time-zone-converter': { bg: '#0369A1', svg: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/><path d="M3.5 12h2M18.5 12h2"/>' },
  'pomodoro-timer': { bg: '#E11D48', svg: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M12 2.5c1.5-1 3.5-.5 4.5 1"/>' },
  'text-case-converter': { bg: '#475569', svg: '<path d="M4 18l4-12 4 12M5.5 14.5h5"/><path d="M15 18l2-5 2 5M15.8 16h2.4"/>' },
  'typing-speed-tester': { bg: '#1D4ED8', svg: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/><path d="M12 18v2"/>' },
  // ---- Local AI Features (5) ----
  'local-ai-chat': { bg: '#E5322D', svg: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/><path d="M12 4l.9 2.4 2.4.9-2.4.9L12 10.6l-.9-2.4-2.4-.9 2.4-.9z"/>' },
  'audio-to-text': { bg: '#7C3AED', svg: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/><path d="M4 21h2M8 21h2M12 21h2M16 21h2M20 21h1" stroke-width="1.4"/>' },
  'speech-to-text': { bg: '#0D9488', svg: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/><path d="M17 6a4 4 0 0 1 0 5M20 4a7 7 0 0 1 0 9"/>' },
  'image-to-text': { bg: '#2563EB', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l4-4 3 3 4-4"/><path d="M17 8h.01M15 12h5"/>' },
  'ai-image-description': { bg: '#DB2777', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 12s3.5-5 9-5 9 5 9 5-3.5 5-9 5-9-5-9-5z"/><circle cx="12" cy="12" r="2.2"/>' }
};
