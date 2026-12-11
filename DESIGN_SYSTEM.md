# Design System — The Open Frontier

**Direction:** an independent editorial publication in the university-press tradition. Warm
ivory reading surfaces, charcoal framing, serif typography, restrained amber and bronze accents.
The original charcoal appearance is kept as a reading preference. No gradients, no drop shadows,
no floating cards, no dashboard chrome.

There are two appearances of one identity:

| Appearance           | Reading surface                                            | Frame                                                  | Status                          |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------ | ------------------------------- |
| **Hybrid** (default) | warm ivory, charcoal type, bronze and amber accents        | charcoal masthead and footer, charcoal editorial bands | the publicly published look     |
| **Charcoal**         | the original charcoal and ink grounds, warm off-white type | same charcoal frame                                    | offered as a reading preference |

The masthead, footer, horizon mark, serif face and amber accent are identical in both. Nothing
in the information architecture changes; only the surface, the text colour and the accent roles.

**Files:** `src/styles/tokens.css` (all values, both appearances) · `src/styles/global.css`
(rules) · `src/styles/civic.css` (participation tools) · `public/theme.js` (appearance resolver).

## 1. Principles

1. **The document is the interface.** Rules, measures and type do the work; boxes and
   shadows do not.
2. **One accent.** Amber marks the current state, the eyebrow, the inline marker. If
   everything is emphasised, nothing is.
3. **Colour never carries meaning alone.** Every claim type is labelled in words as well as
   coloured (WCAG 1.4.1).
4. **Chrome recedes.** Navigation is a text row with a hairline underline, not a pill bar.
5. **Nothing decorative is load-bearing.** No image is required to understand a page.

## 2. Tokens, palette and measured contrast

Colour is declared as **semantic roles** and only then aliased to the historical names, so a
component is written once and both appearances follow:

| Role family | Tokens                                                                                                                            | Purpose                                        |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Surface     | `--surface-page`, `--surface-raised`, `--surface-inset`, `--surface-sunken`, `--surface-field`, `--surface-contrast`              | page, cards, wells, inputs, the editorial band |
| Frame       | `--surface-masthead`, `--surface-footer`, `--border-masthead`                                                                     | charcoal in both appearances                   |
| Text        | `--text-primary`, `--text-secondary`, `--text-muted`, `--text-contrast(-secondary)`, `--text-on-dark(-muted)`, `--text-on-accent` | reading hierarchy and inverse text             |
| Border      | `--border-subtle`, `--border-strong`, `--border-control`, `--border-inverse`                                                      | separators, and the 3:1 control boundary       |
| Accent      | `--accent`, `--accent-text`, `--accent-strong`, `--accent-underline`, `--accent-contrast`                                         | amber fills and marks; bronze text on ivory    |
| State       | `--link*`, `--focus-ring`, `--focus-ring-on-paper`, `--tone-*`                                                                    | links, focus and claim types                   |
| Aliases     | `--ink-800`, `--paper`, `--muted`, `--rule`, `--paper-ground`, …                                                                  | historical names mapped to the roles above     |

### Hybrid (ivory) appearance

| Pair                                                                                  | Ratio                    | AA (4.5) |
| ------------------------------------------------------------------------------------- | ------------------------ | -------- |
| `--text-primary #1C1915` on page `#F6F1E4`                                            | **15.53:1**              | pass     |
| `--text-primary` on raised `#FBF7EE`                                                  | **16.38:1**              | pass     |
| `--text-secondary #443D32` on page                                                    | **9.50:1**               | pass     |
| `--text-muted #5F5748` on page / raised / inset                                       | **6.33 / 6.67 / 5.80:1** | pass     |
| `--accent-text #8A5A12` on page / raised / inset                                      | **5.24 / 5.53 / 4.81:1** | pass     |
| `--accent-strong #6E460C` on page                                                     | **7.32:1**               | pass     |
| `--text-on-accent #0B0A09` on amber                                                   | **8.82:1**               | pass     |
| Claim tones on page                                                                   | **5.63 – 8.46:1**        | pass     |
| Contrast band: `--text-contrast #F4EFE4` and `--accent-contrast #E3A03C` on `#16130F` | **≈15.7 / 8.2:1**        | pass     |

### Charcoal (dark) appearance

| Pair                                                       | Ratio              | AA (4.5) |
| ---------------------------------------------------------- | ------------------ | -------- |
| `--text-primary #F4EFE4` on `#12110F`                      | **16.46:1**        | pass     |
| `--text-secondary #C9C2B2`                                 | **10.64:1**        | pass     |
| `--text-muted #9E9585`                                     | **6.37:1**         | pass     |
| `--accent-text` = amber `#E3A03C`                          | **8.41:1**         | pass     |
| `--text-on-accent` on amber                                | **8.82:1**         | pass     |
| Claim tones on page                                        | **8.14 – 10.95:1** | pass     |
| Contrast band (ivory in this appearance): ink on `#F6F1E4` | **15.53:1**        | pass     |

### Non-text and focus

- `--border-control` is a **UI boundary** and clears 3:1 against the field surface in both
  appearances (4.32:1 ivory page, 6.37:1 charcoal page). `--border-subtle` / `--border-strong`
  remain decorative separators, as before.
- Focus rings clear 3:1 against their ground: ink `#1C1915` on ivory (15.5:1), amber `#E3A03C` on
  charcoal (8.4:1), and the inverse inside the editorial band.
- `prefers-contrast: more` raises separators to control grade and steps muted text up, in both
  appearances, without changing the palette or layout.

Every value above is asserted twice: from the declarations in `tests/design.test.ts`, and from
**computed styles in a real browser** by `npm run check:browser`, which now walks every route in
both appearances at six and two widths respectively.

## 3. Typography

- **Display and body:** a serif stack (`ui-serif`, Iowan Old Style → Palatino → Georgia).
  Deliberately system-resolved: no webfont request, no third-party CSS, no flash of
  unstyled text, no privacy disclosure for font CDNs.
- **Interface and labels:** system sans, uppercase with letterspacing for eyebrows and
  metadata.
- **Identifiers:** monospace for `EV-0001`, `C-001`, relation types.

Fluid scale (`clamp`), body never below 16px:

| Token       | Range     | Use                           |
| ----------- | --------- | ----------------------------- |
| `--step--1` | 13 → 14px | metadata, captions, chips     |
| `--step-0`  | 16 → 17px | body                          |
| `--step-1`  | 19 → 22px | ledes, record titles          |
| `--step-2`  | 22 → 28px | section headings              |
| `--step-3`  | 28 → 40px | page headings, article titles |
| `--step-4`  | 34 → 56px | h1                            |
| `--step-5`  | 40 → 76px | home hero only                |

Prose measure is capped at `66ch` (`--measure`), wider blocks at `82ch`. Line height 1.65
for body, 1.15 for headings, `text-wrap: balance` on headings and `pretty` on paragraphs.

## 4. Spacing, layout and targets

- Spacing scale on a 4px base: `--space-3xs 4px` → `--space-3xl 112px`. Sections are
  separated by `--space-xl` (56px) with hairline rules rather than by boxes.
- Page width `--page-max: 74rem`; gutters `16px` mobile, `24px` from 48rem.
- Index lists switch from one to two columns at `60rem` — the only multi-column layout, and
  it collapses to one column rather than shrinking text.
- **Interaction targets:** `--target-min: 44px`, applied as `min-height` to brand, nav links,
  footer links, index-list links and the skip link. Verified in the browser suite.
- **No horizontal overflow** at 320 / 390 / 768 / 1024 / 1440 / 1920px across 15 routes in the
  default appearance, and at 390 / 1440px in the charcoal appearance. Tables are wrapped in
  `.table-scroll` (contained horizontal scroll, `-webkit-overflow-scrolling: touch`) rather than
  being allowed to widen the document.

## 5. Reading appearance

- **Default:** hybrid ivory. Nothing is stored and nothing is guessed.
- **Control:** “Reading appearance” in the footer offers _Ivory_, _Charcoal_ and _Match system_.
  The choice is one localStorage key (`tof.theme`); no other value is read or written, and a
  browser that blocks storage simply gets the default.
- **No flash:** `public/theme.js` is a same-origin classic script loaded blocking from `<head>`,
  before the stylesheet. It resolves the stored or system preference and sets `data-theme` and
  `data-theme-preference` on `<html>` before first paint. It holds no logic that needs bundling,
  so the production CSP stays `script-src 'self'` with no inline exception.
- **System preferences:** `prefers-color-scheme` is honoured while _Match system_ is selected and
  re-resolved live; `prefers-reduced-motion` still disables all transitions; `prefers-contrast:
more` strengthens separation. `color-scheme` is declared per appearance so native controls match.
- **Metadata:** two `theme-color` metas (ivory for a light OS scheme, charcoal for dark) and one
  `color-scheme` meta. `npm run check:build` verifies the order is theme-script-then-stylesheet on
  every page, and that no executable script is inline.

## 6. Interaction states

| State         | Treatment                                                                      |
| ------------- | ------------------------------------------------------------------------------ |
| Link hover    | Colour → `--amber`, underline → `--amber`                                      |
| Link active   | Colour → `--amber-deep`                                                        |
| Nav hover     | Amber text + 2px amber-deep bottom border                                      |
| Nav current   | `aria-current="page"` + solid amber underline                                  |
| Focus visible | `outline: 3px solid var(--focus-ring)`, `offset: 3px`; ink ring on light bands |
| Skip link     | Off-canvas until focused, then pinned at top-left                              |
| Disabled      | Not used in Phase 0 (no controls are disabled; none are faked)                 |

Focus is never suppressed. There is no `outline: none` anywhere in the stylesheet.

## 7. Social cards

`scripts/generate-social-cards.mjs` composes 1200×630 SVGs and rasterises them with `sharp`.
Output is committed to `public/social/`; `npm run social:cards` is the authoring step.

One frame, five compositions. Every card carries the charcoal surround, the warm ivory surface,
the amber hairline, the brand mark, the wordmark and the domain. The variant changes the
composition so a preview says which part of the publication it belongs to before the small print
is read:

| Variant       | Used by                                                                                      | Composition                                                      |
| ------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `publication` | home, and any page without a bespoke card (`og-default.png`)                                 | bronze eyebrow, amber rule, largest serif title, conviction line |
| `article`     | each Ledger piece (`og-<slug>.png`)                                                          | section label, amber title bar, publication date                 |
| `legislation` | Legislation Tracker (`og-legislation-tracker.png`)                                           | bill-number badges (AB 1, SB 27), bills-tracked count            |
| `civic`       | Contact Your Legislators (`og-civic-response.png`)                                           | “Contact your legislators”, lookup promise, no-autosend line     |
| `evidence`    | Evidence Library and Follow the Money (`og-evidence-library.png`, `og-follow-the-money.png`) | evidence eyebrow, record count or filing promise                 |

Guards:

- Every card is validated at 1200×630 during generation; the browser-independent validator also
  confirms every referenced card exists, decodes as a PNG and is not blank.
- `titleBlock` throws rather than clipping: a title whose last baseline would reach the footer
  rule stops the authoring run. `tests/design.test.ts` exercises that guard.
- `renderCard` keeps the older `{ title, eyebrow, footnote }` shape working for the editorial
  importer, defaulting to the `article` variant.
- Legibility at thumbnail size: titles are 58–72px serif on ivory (≥15:1), labels ≥18px mono-
  spaced sans, and no information is carried by colour alone.
- **Cache refresh:** `/social/*` is served with a seven-day cache, so a card whose artwork changes
  at a stable path can stay stale in social previews. `SOCIAL_IMAGE_VERSION` is appended to the
  `og:image` and `twitter:image` URLs (`?v=2`); bump it whenever the committed artwork changes.
  The build validator fails if a referenced card is unversioned.

**Honest caveat:** text is rasterised through librsvg, which resolves fonts via the host font
database. Regenerating on a machine without Georgia/Times will produce different glyphs. That
is why generation is an authoring step run by a human, and why the PNG bytes — not the
generator — are what the release ships and what CI verifies.

## 8. Accessibility approach

Automated checks are a floor, not a substitute for looking. The browser suite asserts
theme resolution, overflow, contrast, focus rings, target sizes, console cleanliness and the 404
status — in **both appearances** — and screenshots at six widths (default) and two widths
(charcoal) are generated for human review each run (`artifacts/screenshots/`).

Specific commitments:

- Semantic landmarks: `<header>`, `<nav aria-label>`, `<main id="main" tabindex="-1">`, `<footer>`.
- One `<h1>` per page, no skipped heading levels — asserted for every built page.
- Skip link as the first focusable element.
- `prefers-reduced-motion: reduce` disables smooth scroll and all transitions.
- Tables use `<caption>`, `<th scope>`, and stay inside a scroll container.
- Claim types are labelled in text, not colour alone.
- Meaningful `alt`/`aria-label` on every link whose text is not self-describing.

## 9. What is deliberately absent

Gradients, glassmorphism, drop shadows, rounded cards, icon sets, hero stock photography,
animated counters, and any component that exists to signal "modern" rather than to carry
information. The visual language is a printed quarterly that happens to be a website.
