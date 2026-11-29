# KAGURA research website

Has USD/JPY decoupled from US–Japan interest-rate differentials? This repository holds the
static website that presents KAGURA's findings, methods, data visualisations and teaching
material, 1981–2026.

**Site:** https://akiblasco.github.io/kagura-site/

This repository contains only the generated website. It is produced by the project's public
build and is replaced as a whole on each release, so pages should not be edited by hand here.

## What is and is not here

- Included: the published pages, KAGURA's own research statistics (`learning/data/research.json`)
  and figures, and self-hosted fonts and scripts, so the site makes no requests to font or
  script CDNs.
- Not included: the manuscript (an internal draft, not approved for circulation), research code,
  source datasets, monthly series derived from them, and any Bank of Japan-derived records or
  values.

## Data attribution

Board of Governors of the Federal Reserve System (H.10, H.15) and U.S. Bureau of Labor
Statistics, retrieved from FRED, Federal Reserve Bank of St. Louis; Ministry of Finance Japan
(Public Data License 1.0; edited by KAGURA: transformed into changes, monthly values and yield
differentials); Bank for International Settlements. Each provider's terms apply; see the site's
Reproducibility → Data provenance page.

## Third-party software and fonts

Served from this site under their own licences, in `LICENSES/`:

| Component | Licence |
|---|---|
| Material for MkDocs (theme assets) | MIT |
| Font Awesome icons bundled in the theme stylesheet | CC BY 4.0 (notice retained in `assets/stylesheets/`) |
| MathJax 3.2.2 | Apache License 2.0 |
| Plotly.js 2.35.2 | MIT |
| Mermaid 11 | MIT |
| IBM Plex Sans, IBM Plex Mono, Source Serif 4 | SIL Open Font License 1.1 |
