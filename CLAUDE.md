# Violin tuner and metronome tool for violinists and potentially other string musicians - project guide for Claude

Violin Tuner is a static website, hosted on Github Pages, which provides a simple tuner app and metronome functionality for violinists. The tuner works for violin, viola and cello, and the page can be installed as an app that works offline. The Play along tab has the dial, a metronome and a drone, which can all be used together.

**Read the relevant section of [CLAUDE-DECISIONS.md](CLAUDE-DECISIONS.md) before changing how any of these work:** pitch detection, the Tune tab, the Play along tab and its intonation systems, the metronome, the drone, the installable app, or the look of the page. It explains how they work and why, including things that are easy to break without noticing.

## Structure of the project and architectural principles

- Project is hosted at git@github.com:adevine/violin-tuner.git
- Project is deployed through Github Pages. Every commit and push to main results in a new deployment. A sister repo, adevine.github.io, is the root project for the Github Pages account. Note that project uses a CNAME of www.alexdevine.com, so when this repo is deployed it becomes accessible at https://www.alexdevine.com/violin-tuner.
- Since it's deployed through Github Pages, it only contains static page content. The static files should contain simple, easy-to-read HTML, basic Javascript (but as required for sound generation and processing) and CSS.
- index.html holds the page, its styles and its script. Pitch detection is in pitch-detection.js, and manifest.webmanifest and service-worker.js make the page installable as an app.
- The styling should match the appearance of its sister projects, for example the Practice Roulette project hosted at git@github.com:adevine/practice-roulette.git and deployed to https://www.alexdevine.com/practice-roulette/.

## Principles

- Again, simple, static structure. HTML content is 4-spaced indented, with appropriate comments.
- No build step. Pushing to Github alone is enough to trigger a deploy.
- No new dependencies, frameworks or services without asking first.
- No special dashes anywhere (i.e. endash or emdash). Just use hyphens instead.
- Styling is consistent with the Practice Roulette project.
- Tests are in the `tests` folder, and use only Node's built-in test runner and Chrome. Run them all with `node --test` after every change to index.html, pitch-detection.js or service-worker.js, and add tests for new features. See tests/README.md.
- Files that shouldn't be on the website (tests and these notes) are listed in `_config.yml`.
- **Any new file the page needs must be added to `FILES` in service-worker.js**, or it won't work offline.
- **Every browser storage name must start with `violinTuner`**: `violinTuner.someKey` for localStorage and sessionStorage keys (e.g. `violinTuner.mode`), and `violinTuner` for caches and IndexedDB databases. Never use a generic name such as `mode` or `key`. Storage belongs to the whole origin (https://www.alexdevine.com), not to a path, so /practice-roulette/, /call-and-response/ and any other app there read and write the same data, and equal names would overwrite each other. Also:
    - Never clear storage wholesale (e.g. `localStorage.clear()`), as that would delete the other apps' data too.

## Status

Keep this section short: only what is in progress, and ideas for later. The plan for a larger feature gets its own file while it's being built (`CLAUDE-PLAN-<feature>.md`, also listed in `_config.yml`). When it's finished, move the decisions worth keeping to CLAUDE-DECISIONS.md, without the steps and commits, and delete the plan.

In progress: nothing.

Ideas for later:

- A setting for the reference pitch (e.g. 442 Hz).
- Playing a reference tone in the Tune tab.
- An equal temperament option for the Tune tab, for matching a piano.
- Ignoring readings nowhere near an open string in the Tune tab, which would avoid the flat G shown when the A is played after the D (see the known limitations of pitch detection).
- Checking double stops, which would need hearing two notes at once.
- A Just option where notes named like an open string always use the open string's pitch.
