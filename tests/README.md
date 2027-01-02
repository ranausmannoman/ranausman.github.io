# Local portfolio regression checks

Run `python3 tests/site.py` at the repository root with Python 3.9 or later.
It reads the HTML, sitemap, robots, local references and asset keys without a server.
After editing a stylesheet, script or font, run `python3 tests/site.py --refresh-assets`
and review the resulting query-string changes. Versioned social images are checked
but must be updated together with their Open Graph, Twitter and structured references.

Run `node tests/lab-models.cjs` to compare the checked-in examples with the
interactive models. The test enumerates the discrete choices and checks numeric
boundaries, queue saturation, late funding and the two guide budget examples.
After a model change, update the corresponding static worked example before review.

For the browser tests, use a local static server and an existing compatible
Playwright Core and browser installation. For example, in one terminal run

```sh
python3 -m http.server 4188 --bind 127.0.0.1
```

In another terminal at the repository root, set `BROWSER_BIN` to the Chrome
executable, and `PLAYWRIGHT_PATH` to the existing playwright-core module directory
if it is outside the Node module search path. Then run

```sh
node tests/navigation.cjs
node tests/shortcuts.cjs
node tests/consent.cjs
node tests/loading.cjs
node tests/skills.cjs
node tests/architecture.cjs
node tests/lab.cjs
WIDTH=1440 node tests/lab.cjs
node tests/measurement.cjs
node tests/tools.cjs
WIDTH=1440 node tests/tools.cjs
```

Set `ENGINE=webkit` and choose a matching installed WebKit binary and runner for
a second engine. On macOS the WebKit tests use Option-Tab to include links.
Override `PREVIEW_URL` for a different local port. Requests are restricted to the
local preview and controlled browser fixtures. Downloads use disposable browser
contexts. The delay and layout-shift assertion in loading.cjs is Chromium-only.
These checks do not measure production traffic or prove search indexing.

The skills directory uses a local search index. Each entry in `skills/catalog.json`
contains a zero-based category, source, and repository folder. A trailing 1 on
selected files preserves the source collection’s critical risk label. Each source
is a GitHub repository name and a pinned revision. The examples map holds task
summaries keyed by repository and skill name. The static pages always link
directly to the corresponding SKILL.md files. Keep the index, source labels,
category lists, counts and search integrity digest in sync when refreshing.
The site test compares the static URLs with the index and checks browser policies.
The skills suite compares every listing's name, publisher, source label and task
summary against the same index. It exercises filters, direct links, privacy, keyboard controls
and unavailable, delayed or altered data. It never runs a listed skill.

The architecture suite checks the featured migration review, six other services,
sample decisions, contact destinations, worksheet bytes, budgets, overlap limits
and export values. The measurement suite checks the content group, service
and sample events, withdrawal and search privacy. It serves local pages
under an intercepted production URL and stubs the Google tag. It inspects queued
events and blocks outbound traffic. It never sends email or test leads to GA4.


The lab browser suite checks 13 downloadable reports, form validation, keyboard
and fragment navigation, illustrated guide comparisons, the OpenVitals simulation,
and static fallback behavior with JavaScript disabled or individual files blocked.
Use the measurement suite to check consent and event payloads, including toolkit
downloads and consultation links. No Google credentials are needed.
