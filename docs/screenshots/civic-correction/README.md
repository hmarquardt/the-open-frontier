# Civic Response reader-journey screenshots

These images are the rendered evidence for the usability correction: the reader journey is
followed from the Legislation Tracker, not from the civic hub, at 1440px and 390px.

| File                                    | What it shows                                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `reader-journey-01-tracker-desktop.png` | The AB 1 tracker row in a 1440x900 viewport: official bill, related coverage, legislators, message |
| `reader-journey-02-find-desktop.png`    | State and confirmed district selected: two senators and the representative, grouped, with sources  |
| `reader-journey-03-context-desktop.png` | The bill carried into the composer: provisions, sources, expanded topics, editable questions       |
| `reader-journey-04-compose-desktop.png` | The composer form: stance choices, position, topics and the editable draft area                    |
| `reader-journey-05-tracker-mobile.png`  | The same tracker row in a 390px viewport                                                           |
| `reader-journey-06-find-mobile.png`     | The same lookup on mobile, including the official state lookup channel                             |
| `reader-journey-07-context-mobile.png`  | The bill context on mobile                                                                         |
| `reader-journey-08-compose-mobile.png`  | The composer on mobile                                                                             |
| `reader-journey-09-article-panel.png`   | The article panel that sits after the introduction and before the body                             |
| `reader-journey-10-federal-fixture.png` | The federal branch, driven by the test fixture (never published)                                   |

Regenerate them with:

```sh
npm run build
npm run check:browser     # writes diagnostic viewport captures to artifacts/screenshots/
```

`artifacts/` is ignored by Git; the files above are resized copies of
`artifacts/screenshots/journey-*.png`. Nothing here is a design mock-up: every image is a capture
of the built site, and the same run asserts the controls are at least 44px tall, focus rings are
visible, and no civic panel overflows its container. Diagnostic captures are bounded and
viewport-only; if a capture fails, the run prints a warning with the path, URL and error without
failing otherwise successful functional assertions.
