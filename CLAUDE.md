# Violin tuner and metronome tool for violinists and potentially other string musicians - project guide for Claude

Violin Tuner is a static website, hosted on Github Pages, which provides a simple tuner app and metronome functionality for violinists.

## Structure of the project and architectural principles

- Project is hosted at git@github.com:adevine/violin-tuner.git
- Project is deployed through Github Pages. Every commit and push to main results in a new deployment. A sister repo, adevine.github.io, is the root project for the Github Pages account. Note that project uses a CNAME of www.alexdevine.com, so when this repo is deployed it becomes accessible at https://www.alexdevine.com/violin-tuner.
- Since it's deployed through Github Pages, it only contains static page content. The static files should contain simple, easy-to-read HTML, basic Javascript (but as required for sound generation and processing) and CSS.
- The styling should match the appearance of its sister projects, for example the Practice Roulette project hosted at git@github.com:adevine/practice-roulette.git and deployed to https://www.alexdevine.com/practice-roulette/.

## Principles

- Again, simple, static structure. HTML content is 4-spaced indented, with appropriate comments.
- No build step. Pushing to Github alone is enough to trigger a deploy.
- No new dependencies, frameworks or services without asking first.
- No special dashes anywhere (i.e. endash or emdash). Just use hyphens instead.
- Styling is consistent with the Practice Roulette project.

## Status

Track current updates and next steps here in this section.

### Done: violin tuner (2026-12-12, tested locally in a browser)

- Everything is in a single static page, index.html, with no libraries. The microphone is read with the Web Audio API (echo cancellation, noise suppression and automatic volume turned off, as they distort instruments).
- Pitch detection is a hand-written McLeod Pitch Method (`detectPitch()`), checked about 25 times a second on 4096 samples (about 90 ms of sound, long enough for the cello's low C), then smoothed with the median of the last 5 readings. Tested against generated string-like tones (44.1 and 48 kHz, weak fundamentals, noise): smoothed readings within 1 cent for all three instruments.
- Strings are tuned in pure fifths from A = 440 Hz: G = A * 4/9, D = A * 2/3, E = A * 3/2. Within 5 cents counts as in tune (green).
- Auto mode compares the note to the nearest string, or the user can click a string to tune only that one.

### Done: viola and cello (2026-12-12)

- Violin, Viola and Cello buttons above the start button. The choice is remembered in localStorage (`instrument` key). Switching instrument goes back to Auto mode.
- Instruments and their strings are defined in `INSTRUMENTS`, each with its own `minFrequency` (violin 100 Hz, viola 80 Hz, cello 50 Hz). Viola: C = A * 8/27, G, D, A as on the violin. Cello: an octave below the viola (A = 220 Hz).
- The string buttons are now built by `showStringButtons()` for the chosen instrument.
- The page heading is now "String Instrument Tuner", but the browser tab title stays "Violin Tuner" to match the URL.

### Next steps

- Metronome.
- Possibly: a setting for the reference pitch (e.g. 442 Hz), and playing a reference tone.
