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

### Done (all tested with a violin, and installed on a Mac and Android, as of 2026-12-13)

- **Files:** index.html (page, styles and script), pitch-detection.js (standalone `detectPitch()`, no dependencies), manifest.webmanifest, service-worker.js, and `images/` (icons). No libraries. Local test recordings live in the git-ignored `scratch/` folder.
- **Tuner:** microphone read with the Web Audio API (echo cancellation, noise suppression and automatic volume off). Hand-written McLeod Pitch Method on 4096 samples about 25 times a second, smoothed with the median of the last 5 readings. Within 5 cents counts as in tune (green). Violin, viola and cello are defined in `INSTRUMENTS`; the instrument, mode, intonation and key are remembered in localStorage.
- **Open strings mode:** always pure fifths from A = 440 Hz (cello an octave below the viola). Auto picks the nearest string, or a string button locks to one string.
- **Any note mode:** Equal temperament (default, `DEFAULT_INTONATION`), Pythagorean and Just. Notes are identified by their number of fifths above A. Pythagorean and Just use a key picker (default D): the key note is tuned in pure fifths from A, so it matches the open strings; the key's 12 notes run from 5 fifths below it to 6 above, which sets the spelling (e.g. D♯ vs E♭, 23.5 cents apart in Pythagorean). Equal temperament is spelled as in D. Just uses the 5-limit ratios in `JUST_RATIOS` measured from the key note, so it accepts the syntonic comma: an open string that is the key's 3rd, 6th or 7th reads 21.5 cents off, and a note under the dial says so. The shown note only switches once another is 20 cents closer (`NOTE_SWITCH_MARGIN_CENTS`). Vibrato averaging was built and removed as not worth it.
- **Octave errors:** the muted violin's G string was read an octave high, as its fundamental is weak. Fixed in `detectPitch()` with interpolated peak heights and an octave check (`OCTAVE_THRESHOLD` 0.97) after the first peak at `PEAK_THRESHOLD` 0.9. Raising `PEAK_THRESHOLD` instead made the A read as A / 3 when the D rings faintly. Trade-off: a fingered note an octave above an open string reads an octave low if that open string rings within about 15 dB. Known limitation: the A played straight after a loudly ringing D reads as a flat G for about 0.85 seconds. A debug tool that downloaded raw microphone audio as a WAV file was used to tune this, then removed (see git history if needed again).
- **Installable app (PWA):** network-first service worker (always fetches fresh, uses saved copies only offline, so no version numbers to update). **Any new file the page needs must be added to `FILES` in service-worker.js**, or it won't work offline. `images/icon.svg` is the icon source; re-render the PNGs with macOS Quick Look (`qlmanage -t -s <size>`) if it changes. iPhones install with Share, then "Add to Home Screen".
- **Phone layout:** instructions behind a "?" header button, the dial centered between the buttons, and buttons narrow enough (everywhere, no phone-only rules) for each row to fit on an iPhone 16. Heading is "String Instrument Tuner"; the tab title stays "Violin Tuner" to match the URL.
- **Possible later additions:** an equal temperament option for Open strings mode; a tonic drone for Just mode; checking double stops (Just measures from the key note, not the lower note of a double stop); a hybrid Just option using open string pitches; ignoring readings nowhere near an open string in Open strings mode.

### Next steps

- Metronome.
- Possibly: a setting for the reference pitch (e.g. 442 Hz), and playing a reference tone.

### Decisions

- High notes (2026-12-12): `detectPitch()` is within 1 cent up to E6 and about 2 cents at A6, but gets worse above and can read an octave wrong around A7. Not fixed, as players reaching those notes are unlikely to use this tuner; `MAX_FREQUENCY` is 2100 Hz (about C7). If needed later, measure across several repeats of the note and divide.
