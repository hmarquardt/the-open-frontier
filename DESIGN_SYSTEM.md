# Design System — The Open Frontier

**Direction:** a restrained investigative publication. Deep charcoal and ink grounds, warm
off-white serif typography, a single amber accent used as punctuation rather than decoration.
No gradients, no drop shadows, no floating cards, no dashboard chrome.

**Files:** `src/styles/tokens.css` (all values) · `src/styles/global.css` (all rules).

## 1. Principles

1. **The document is the interface.** Rules, measures and type do the work; boxes and
   shadows do not.
2. **One accent.** Amber marks the current state, the eyebrow, the inline marker. If
   everything is emphasised, nothing is.
3. **Colour never carries meaning alone.** Every claim type is labelled in words as well as
   coloured (WCAG 1.4.1).
4. **Chrome recedes.** Navigation is a text row with a hairline underline, not a pill bar.
5. **Nothing decorative is load-bearing.** No image is required to understand a page.

## 2. Palette and measured contrast

Every foreground/background pair was measured before adoption. Ratios are computed against
the page ground (`--ink-800 #12110F`) unless stated.

| Token                   | Value     | Ratio       | AA normal text (4.5) | AA large (3.0) |
| ----------------------- | --------- | ----------- | -------------------- | -------------- |
| `--paper`               | `#F4EFE4` | **16.46:1** | pass                 | pass           |
| `--paper-dim`           | `#C9C2B2` | **10.64:1** | pass                 | pass           |
| `--muted`               | `#9E9585` | **6.37:1**  | pass                 | pass           |
| `--amber`               | `#E3A03C` | **8.41:1**  | pass                 | pass           |
| `--amber-deep`          | `#B87B22` | **5.30:1**  | pass                 | pass           |
| `--tone-verified`       | `#8FC29A` | **9.30:1**  | pass                 | pass           |
| `--tone-attributed`     | `#A9C5DF` | **10.55:1** | pass                 | pass           |
| `--tone-disputed`       | `#F0917F` | **8.14:1**  | pass                 | pass           |
| `--tone-hypothesis`     | `#D8C48A` | **10.95:1** | pass                 | pass           |
| `--tone-interpretation` | `#C8AEDE` | **9.49:1**  | pass                 | pass           |
| `--tone-unknown`        | `#9E9585` | **6.37:1**  | pass                 | pass           |

Light band (`--paper-ground #F4EFE4`):

| Pair                                | Ratio       | Note              |
| ----------------------------------- | ----------- | ----------------- |
| `--paper-ink #12110F` on paper      | **16.46:1** | body text         |
| `--paper-ink-soft #4A4438` on paper | **8.42:1**  | secondary text    |
| `--paper-amber #8A5A12` on paper    | **5.16:1**  | links and markers |

Focus rings:

| Ring                            | Against     | Ratio       |
| ------------------------------- | ----------- | ----------- |
| `--focus-ring #E3A03C`          | dark ground | **8.41:1**  |
| `--focus-ring-on-paper #12110F` | light band  | **16.46:1** |

Borders (`--rule #2F2B24` at 1.34:1, `--rule-strong #4A4438` at 1.95:1) are **decorative
separators, not UI boundaries** — no control relies on them for discoverability, which is
why they are not held to the 3:1 non-text threshold. Interactive affordance comes from
underlines, labels and focus rings.

These values are re-measured at runtime by `npm run check:browser`, which computes contrast
from computed styles on 12 routes at 6 viewport widths. If a token changes and breaks AA, the
browser suite fails.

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
- **No horizontal overflow** at 320 / 390 / 768 / 1024 / 1440 / 1920px across 12 routes.
  Tables are wrapped in `.table-scroll` (contained horizontal scroll, `-webkit-overflow-scrolling: touch`)
  rather than being allowed to widen the document.

## 5. Interaction states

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

## 6. Social cards

`scripts/generate-social-cards.mjs` composes a 1200×630 SVG (amber hairline, brand mark,
wordmark, eyebrow, wrapped serif title, rule, tagline, domain) and rasterises it with
`sharp`. Output is committed to `public/social/`.

- Default card: `og-default.png`, used by every page without a bespoke card.
- Per-page cards: `og-<slug>.png`, wired via `socialImage` in article frontmatter. The
  infrastructure is live — all three founding pieces ship their own card.
- Card asset → one source of truth: `site.ts` holds `DEFAULT_SOCIAL_IMAGE`, and the build
  validator confirms every referenced card exists and decodes at exactly 1200×630.

**Honest caveat:** text is rasterised through librsvg, which resolves fonts via the host font
database. Regenerating on a machine without Georgia/Times will produce different glyphs. That
is why generation is an authoring step run by a human, and why the PNG bytes — not the
generator — are what the release ships and what CI verifies.

## 7. Accessibility approach

Automated checks are a floor, not a substitute for looking. The browser suite asserts
overflow, contrast, focus rings, target sizes, console cleanliness and the 404 status; on top
of that, screenshots at six widths are generated for human review each run
(`artifacts/screenshots/`).

Specific commitments:

- Semantic landmarks: `<header>`, `<nav aria-label>`, `<main id="main" tabindex="-1">`, `<footer>`.
- One `<h1>` per page, no skipped heading levels — asserted for every built page.
- Skip link as the first focusable element.
- `prefers-reduced-motion: reduce` disables smooth scroll and all transitions.
- Tables use `<caption>`, `<th scope>`, and stay inside a scroll container.
- Claim types are labelled in text, not colour alone.
- Meaningful `alt`/`aria-label` on every link whose text is not self-describing.

## 8. What is deliberately absent

Gradients, glassmorphism, drop shadows, rounded cards, icon sets, hero stock photography,
animated counters, and any component that exists to signal "modern" rather than to carry
information. The visual language is a printed quarterly that happens to be a website.
