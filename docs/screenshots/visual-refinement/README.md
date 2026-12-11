# Visual refinement — hybrid editorial appearance

Before/after evidence for the appearance change: the site now defaults to warm ivory reading
surfaces inside the same charcoal masthead, footer and horizon mark, with the original charcoal
appearance kept as a reading preference in the footer. No content, route, schema or interaction
was changed.

## How the images were made

- **Before:** the live site at `theopenfrontier.org` on the release the branch starts from
  (`main` at `2e12176`, deployed commit `2e121766…f95e`). Full-page captures at 1440×900 and
  390×844, Chromium, `prefers-reduced-motion: reduce`.
- **After:** the same pages from a local build of this branch, same browser, same viewport, same
  settings. Captured with the appearance control left at its default (ivory).
- **Composites:** the left panel is before, the right panel is after. Desktop panels show the
  first 1000 CSS pixels; mobile panels show the first 1150. Nothing is retouched, cropped
  laterally, or annotated.

Full-page, full-resolution captures (both appearances) stay out of the repository in
`artifacts/visual-refinement/{before,after,after-dark}/`; `artifacts/` is git-ignored and is
review evidence, not a published asset.

## Pages

| File                                                              | Page                                                       |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `home-1440-before-after.png`, `home-390-before-after.png`         | Homepage                                                   |
| `article-1440-before-after.png`, `article-390-before-after.png`   | Ledger article, _The December 2026 AI governance timeline_ |
| `tracker-1440-before-after.png`, `tracker-390-before-after.png`   | Legislation Tracker                                        |
| `civic-1440-before-after.png`, `civic-390-before-after.png`       | Contact Your Legislators (`/civic-response/`)              |
| `evidence-1440-before-after.png`, `evidence-390-before-after.png` | Evidence Library                                           |
| `money-1440-before-after.png`, `money-390-before-after.png`       | Follow the Money                                           |

## Social cards

| File                                       | Variant                             | Before                            |
| ------------------------------------------ | ----------------------------------- | --------------------------------- |
| `social-publication-before-after.png`      | `publication` (`og-default.png`)    | the previous generic card         |
| `social-article-before-after.png`          | `article` (per Ledger piece)        | the previous generic card layout  |
| `social-legislation-before-after.png`      | `legislation` (Legislation Tracker) | the pages served the generic card |
| `social-evidence-before-after.png`         | `evidence` (Evidence Library)       | the pages served the generic card |
| `social-follow-the-money-before-after.png` | `evidence` (Follow the Money)       | the pages served the generic card |

Cards are 1200×630 PNGs; these sheets show each at 600px wide, before on the left, after on the
right. The committed originals are in `public/social/` and are what the build ships.

## What changed, in one line each

- Warm ivory page, raised and inset surfaces for prose, records, tables, code and civic tools;
  charcoal masthead, footer and editorial bands; bronze accent for text on ivory, amber retained
  for marks and fills.
- Semantic colour roles with the historical token names aliased to them, so every component
  flipped without being rebuilt.
- A footer reading-appearance control (Ivory default, Charcoal, Match system) resolved before
  first paint by `public/theme.js`.
- Five social-card compositions on one charcoal-and-ivory frame.
