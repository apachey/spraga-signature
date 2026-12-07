# Handoff: Spraga Email Signature Generator

_Last updated: 2026-12-04._

## Current state
- Repo: github.com/apachey/spraga-signature. Production: https://spraga-signature.vercel.app (Vercel, deploys from `main`).
- PR #1 (themes Mint/Mango/Peach + 112px logo + 448px logos) was **merged on 2026-10-02** (merge commit `39201ef`).
- After that, the owner pushed two commits directly to `main`:
  - `cbc42b6` Improve email signature color handling in dark mode
  - `9b09d78` Preserve all signature palettes with linked PNG slices
- Architecture is no longer static-only: the signature is a 594×147 table of **7 PNG slices** rendered server-side by
  `api/signature-image.js` → `lib/signature-renderer.js` (`@napi-rs/canvas`, bundled Liberation Sans in `fonts/`).
  Palette and slice geometry are in `signature-config.js` (`IMAGE_VERSION = "1"`, keep the v1 contract stable;
  add a new version instead of changing rendering). `npm run build` copies `index.html`, `signature-config.js`, `assets/` to `public/`.
- Branch `claude/festive-meitner-3ebs38` has had `origin/main` merged into it (no rewrite) and contains only this file on top of `main`.
- `README-DEPLOY.txt` on `main` already describes 14 combinations and the dark-mode/PNG approach.

## Version 2 (merged to `main` and live in production, 2026-12-04, merge `0093587`)
- Production checked after deploy: page serves v2, 63/63 v2 slices and 21/21 sampled v1 slices return 200, old assets intact,
  real HTTPS copy puts 7 absolute v2 image URLs and the market links on the clipboard, no console errors.
- Polish pass (axe 0 violations at 1440/320 px; Lighthouse a11y 100, best practices 100, performance 99, 276 KiB).
- Spec: `docs/SPEC-v2.md`. `IMAGE_VERSION = "2"`; v1 renderer and all v1 assets untouched (98/98 slices byte-identical to before).
- `signature-config.js`: `THEMES_V2` (guideline colour names), `COUNTRIES` + `countryLinks()` (website only for markets that have one, today France; Instagram falls back to France), `LINKEDIN`.
- Renderer v2: Inter (Medium/SemiBold, OFL, `fonts/`), recoloured logos (`tools/make-v2-logos.py`), Magnific contact icons as tinted masks
  (`assets/v2-contact-*.png`, `tools/make-v2-icons.py`, vector masters in `tools/contact-icons/`), `t` = market label for website/Instagram.
- Page: white, Greeny/Husk, Seriguela headings as SVG outlines (`tools/seriguela-svg.py`, font not in repo), market select,
  theme cards from `THEMES_V2`, Invert disabled for Transparent, light/dark mail preview toggle; market/theme remembered in localStorage.
- `npm test`: 6/6 (v1 frozen + v2 colours, icons, contrast, market links, label validation). Playwright desktop 1360 and iPhone 13: no errors, no 4xx, no horizontal scroll.
- Still open: market addresses for DE site, UA Instagram, CZ/PT/ES; real mail-client checks (see below).

## Verified on 2026-12-04 (version 1, production)
- `npm ci`, `npm test` (3/3 pass), `npm run build` locally.
- Production `index.html` is byte-identical to `main`.
- All 78 files in `assets/` return 200 on production (old 100px logos, `*-logo-448.png`, mint/mango/peach).
- Renderer on production: 98/98 requests 200 (7 themes × normal/inverted × 7 parts), with a long Cyrillic name and long role.
- Playwright on production, all 14 combos with a long name/role/phone: table 594×147, 7 images, none broken,
  no `data:`/`<svg>` in the signature, no JS errors, no 4xx. Long text auto-shrinks and fits visually.
- Mobile 375px: no horizontal scroll, theme selector 4×2 renders correctly.

## Still NOT verified (needs a human with real mail clients)
- Real paste into Gmail settings + received email in Gmail (web/iOS/Android), Apple Mail (iPhone/Mac), Spark, Outlook,
  light and dark mode, reply/forward. This is the main open item (see "PRIORITY CLIENT CHECKS" in README-DEPLOY.txt).

## Minor notes / optional
- On mobile the preview stage has a lot of empty space under the scaled signature (cosmetic).
- Theme buttons: old 4 use fruit icons, Mint/Mango/Peach use the mini logo (as chosen in PR #1); could be unified if a fruit icon set is provided.
- Logo master SVG + generator script for the 448px logos are still not in the repo (scratchpad of the earlier session is gone);
  recipe: replace `#042F20`/`#69AC3E` in the SVG with theme colours, render 439px wide with cairosvg, centre on 448×448 transparent RGBA.
- Rules: never delete/rename/move anything in `assets/`; don't add auth to `/api/signature-image`.
