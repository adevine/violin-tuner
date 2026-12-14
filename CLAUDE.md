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

- Everything is in one static page, index.html, except the pitch detection, which is in pitch-detection.js (a standalone file with no dependencies, loaded by a plain `<script>` tag before the page's script; added 2026-12-13). No libraries. The microphone is read with the Web Audio API (echo cancellation, noise suppression and automatic volume turned off, as they distort instruments).
- Pitch detection is a hand-written McLeod Pitch Method (`detectPitch(samples, sampleRate, minFrequency, maxFrequency)` in pitch-detection.js, with its own thresholds there), checked about 25 times a second on 4096 samples (about 90 ms of sound, long enough for the cello's low C), then smoothed with the median of the last 5 readings. Tested against generated string-like tones (44.1 and 48 kHz, weak fundamentals, noise): smoothed readings within 1 cent for all three instruments.
- Strings are tuned in pure fifths from A = 440 Hz: G = A * 4/9, D = A * 2/3, E = A * 3/2. Within 5 cents counts as in tune (green).
- Auto mode compares the note to the nearest string, or the user can click a string to tune only that one.

### Done: viola and cello (2026-12-12)

- Violin, Viola and Cello buttons above the start button. The choice is remembered in localStorage (`instrument` key). Switching instrument goes back to Auto mode.
- Instruments and their strings are defined in `INSTRUMENTS`, each with its own `minFrequency` (violin 100 Hz, viola 80 Hz, cello 50 Hz). Viola: C = A * 8/27, G, D, A as on the violin. Cello: an octave below the viola (A = 220 Hz).
- The string buttons are now built by `showStringButtons()` for the chosen instrument.
- The page heading is now "String Instrument Tuner", but the browser tab title stays "Violin Tuner" to match the URL.

### Done: Any note mode (planned 2026-12-12, finished 2026-12-13)

Goal: besides tuning open strings, detect any note played and show how far it is from in tune, in a chosen intonation system.

Decided:

- Open strings mode stays exactly as it is, always tuned to pure fifths, whatever intonation system is chosen for Any note mode.
- Any note mode offers three intonation systems: Equal temperament, Pythagorean and Just. Equal temperament is the default for now, set by a single constant in the JavaScript (e.g. `DEFAULT_INTONATION`) so it is a one line change.
- No vibrato averaging (decided 2026-12-13, after first building it as a setting): someone checking their pitch is unlikely to be using vibrato, so it was not worth the extra option and code.
- Just mode accepts the syntonic comma. The key note is anchored to A by pure fifths (as the open strings are), so scale degrees 1, 2, 4 and 5 match the open strings, but degrees 3, 6 and 7 are 21.5 cents lower than the fifths-based pitch. So an open string that is the 3rd, 6th or 7th of the key reads 21.5 cents sharp (e.g. open E and A in C major), and the open G reads 21.5 cents flat in A minor (9/5). This is correct just intonation and tells the player to use a fingered note there. A short note explaining it when the chosen key affects an open string would be helpful.
- Pythagorean and Just both use one shared key picker (the 12 tonics; major and minor keys on the same tonic share the same notes). Equal temperament needs no key. (Revised 2026-12-12: Pythagorean was first thought to need no key, but on the violin Pythagorean scales and melodies are built from the key's tonic, and the key decides which sharps and flats are used. See below.)
- The tonic is always anchored to the open strings by pure fifths from A = 440 Hz, as violinists tune key notes so the open strings ring. So with D, G, A or E as the key note, the key note matches the open string exactly.
- Just mode measures each note from the tonic, which is what a player hears when practicing a scale or melody against a tonic drone. It does not check double stops: in a double stop the upper note is tuned pure to the lower note, not the tonic, and the tuner only hears one note at a time.
- High notes are not being fixed for now (see Decisions below).

Proposed design (to confirm when building):

- "Open strings" and "Any note" mode buttons, styled like the instrument buttons. In Any note mode, the string buttons are replaced by Equal, Pythagorean and Just buttons, plus a key dropdown (12 key notes) shown for Pythagorean and Just. Choices are remembered in localStorage.
- Equal temperament: 100 cents per semitone from A = 440 Hz. Strings tuned in pure fifths read slightly off (G -3.9, D -2.0, E +2.0 cents, viola and cello C -5.9 cents, which shows red). A short note under the dial explains this.
- Pythagorean: notes are built from the tonic by pure fifths, which (as the tonic is anchored to A by pure fifths) gives the same pitches as the chain of fifths from A. What the key changes is which version of each sharp or flat note is meant: in Pythagorean, D♯ and E♭ (and G♯ and A♭, A♯ and B♭, etc.) are 23.5 cents apart, e.g. a high leading tone D♯ in E major but a low E♭ in B♭ major. For a tonic at position t on the chain of fifths (A = 0, E = +1, D = -1, etc.), use the 12 notes from t - 5 to t + 6. This covers the major scale, natural, harmonic and melodic minor, the raised 4th and the lowered 2nd. For example D gives E♭ B♭ F C G D A E B F♯ C♯ G♯, A gives B♭ to D♯, and E gives F to A♯.
- Just: one 5-limit table per key note, covering major and minor: 1, 16/15, 9/8, 6/5, 5/4, 4/3, 45/32, 3/2, 8/5, 5/3, 9/5, 15/8.
- Note names show the octave (e.g. F♯5), spelled from the key's 12 notes in Pythagorean and Just modes. Equal temperament uses the D set (E♭ B♭ F C G D A E B F♯ C♯ G♯), which suits the common string keys.
- The shown note only changes once another note is clearly closer (`NOTE_SWITCH_MARGIN_CENTS`, 20 cents closer, so 60 cents in equal temperament), to stop it flickering between neighbors.
- Build order, one commit each:
    1. Done (2026-12-13, tested with a violin): Any note mode with equal temperament. Mode buttons, intonation buttons built from `INTONATIONS` (only `equal` so far, each with a `centsAboveA(fifths)` function), notes identified by their number of fifths above A (`noteNameByFifths()`, `octaveOf()`, `nearestNote()`), and the mode and intonation choices saved in localStorage (`mode`, `intonation`). A "Smooth out vibrato" checkbox was also built, then removed (see Decided above). Any note mode currently always uses the D set of 12 notes (`NOTE_FIFTHS`). `MAX_FREQUENCY` raised from 1500 to 2100 Hz (about C7) so notes up to C7 aren't read an octave low. Tested in Node with generated tones: every note from C2 to C7 named correctly, within 1.3 cents up to E6.
    Found in manual testing (2026-12-13), and fixed: the open G string on a real violin is often read an octave high (391 Hz). Likely cause: the G string's fundamental and other odd harmonics are weak next to the 2nd harmonic, so the sound almost repeats every half period, and `detectPitch()` picks the half period (reproduced with generated tones whose odd harmonics are very weak). A temporary debug tool (shown with `?debug`, `recordDebugAudio()`, removed again in the same commit as the fix; see git history if it is needed again) downloaded 5 seconds of raw microphone audio as a 32 bit float WAV file, to tune the fix against real recordings (kept locally in the git-ignored `scratch/` folder). Recordings of a muted violin's open strings (44.1 kHz, G fundamental 23 dB below the 2nd harmonic) showed the half period lining up about 0.92 as well as the full period. Fix: the peak heights in `detectPitch()` are now interpolated (not just whole samples), and after choosing the first peak at least `PEAK_THRESHOLD` (0.9, unchanged) times the highest, an octave check moves to the peak at twice the lag while the current peak is below `OCTAVE_THRESHOLD` (0.97) times it. A first attempt raised `PEAK_THRESHOLD` itself to 0.97, which fixed the G but made the open A sometimes read as 146.7 Hz (A / 3) when the D string sounds faintly as well, as the two together only fully repeat every 3 periods of the A. With the octave check, all four recordings and all generated tests are read correctly; the A with the D sounding is handled as before the change (up to about 12 dB below the A). Known trade-off: a fingered note an octave above an open string (e.g. G4) is read an octave low if that open string actually sounds at about 15 dB below it or louder (before: about 12 dB), as that is nearly indistinguishable from a muted open G. Confirmed with the violin, including third finger notes an octave above the open strings (G4, D5, A5). Known limitation: playing the A straight after the D, while the D still rings loudly, reads about 0.85 seconds as 146.6 Hz (shown as a flat G in Open strings mode with Auto) before settling on the A. Left as is for now; a possible later improvement is to ignore readings nowhere near an open string in Open strings mode.
    2. Done (2026-12-13): Pythagorean, with the key picker. `INTONATIONS.pythagorean` (`centsAboveA` = fifths * 701.955 cents), with a `usesKey` flag on each system; a key dropdown (`KEY_FIFTHS`: C C♯ D E♭ E F F♯ G A♭ A B♭ B, default `DEFAULT_KEY` D) shown only for systems that use a key, saved in localStorage (`key`, as a number of fifths above A). `keyNotes()` gives the 12 notes from 5 fifths below the key note to 6 above it; equal temperament always uses D's notes (`EQUAL_TEMPERAMENT_SPELLING_KEY`). Tested in Node: D, C, E and E♭ major scales read as the right notes at 0 cents, a high G♯ in E♭ major reads as A♭ +23.5 cents, and the open strings read 0 cents in D.
    3. Done (2026-12-13, tested with a violin): Just. `INTONATIONS.just`: the key note tuned in pure fifths from A, then the pure interval up from it, from `JUST_RATIOS` (by the note's number of fifths from the key note: -5 16/15, -4 8/5, -3 6/5, -2 9/5, -1 4/3, 0 1, +1 3/2, +2 9/8, +3 5/3, +4 5/4, +5 15/8, +6 45/32). `centsAboveA(fifths, keyNote)` now takes the key note (`currentKeyNote()`). `showOpenStringsHelp()` says which of the instrument's open strings are out of tune in the chosen key (e.g. "In the key of C, the open A and E strings are 21.5 cents sharp, so use a fingered note instead."); it is empty for equal temperament and Pythagorean. Tested in Node: C and D major scales read 0 cents, every note of every key in 4 octaves reads 0 cents with the right name, open A and E read +21.5 in C, open G reads -21.5 in A.

Possible later additions:

- An equal temperament option for Open strings mode, for matching a piano.
- Playing a tonic drone (see the reference tone idea in Next steps), to go with Just mode.
- Checking double stops, which would need hearing two notes at once (much harder), or a workaround such as picking the lower note and then playing the upper one.
- A hybrid Just option where notes named like an open string always use the open string's pitch.

### Done: installable app (PWA) (2026-12-13)

- `manifest.webmanifest`: name "String Instrument Tuner", short name "Tuner", standalone display, theme color the header green, icons in `images/` (192 and 512 pixels, listed for both "any" and "maskable", as the drawing stays within the central safe circle).
- `service-worker.js`, registered at the end of index.html's script: network first. Every request for the site's own files is fetched fresh (`cache: 'no-cache'`, so the server is always checked) and a copy saved; saved copies are only used offline. So new pushes reach people straight away, with no version numbers to update. All files are also saved when the service worker installs, from its `FILES` list: **any new file the page needs must be added to `FILES`**, or the tuner won't work offline.
- Icon: `images/icon.svg` is the source (a tuning dial with the needle straight up in the green in tune zone, with flat and sharp signs, in navy on cream to match the Practice Roulette icon). The PNGs (`icon-192.png`, `icon-512.png`, and the 180 pixel `apple-touch-icon.png` for iPhones and iPads) were rendered from it with macOS Quick Look (`qlmanage -t -s <size>`), as no other SVG converter is installed. Re-render them if the SVG changes.
- iPhones and iPads have no install prompt: Share, then "Add to Home Screen".
- Tested in Node: the manifest is valid and its icons exist, every file linked from index.html and in `FILES` exists, and the service worker fetches fresh with no-cache, saves a copy, falls back to the copy offline, and leaves other sites and non-GET requests alone. Tested installed and offline on a Mac; not yet tested on a phone.

### Done: tidier layout for phones (2026-12-13)

- The instructions are hidden behind a "?" button at the right of the header (`toggleInstructions()`), so the dial fits on a phone screen without scrolling.
- Less empty space: the error message line is hidden when empty, and the dial's SVG is trimmed to the drawing (`viewBox` 0 0 300 161, pivot at y = 146). The space that was below the reading is now split evenly above and below the dial, to center it between the buttons.
- The string buttons and the choice buttons are narrower everywhere (no phone-only rules), and Equal temperament's button says "Equal temp.", so Auto plus four strings, and the three intonation buttons, each fit in one row on an iPhone 16 (393 pixels wide; the strings fit down to 375 pixels). Checked by rendering the rows with macOS Quick Look.

### Next steps

- Metronome.
- Possibly: a setting for the reference pitch (e.g. 442 Hz), and playing a reference tone.

### Decisions

- High notes (2026-12-12): detecting any note (not just open strings) is being planned. Tested with `MAX_FREQUENCY` raised to 4200 Hz, `detectPitch()` is within 1 cent up to E6 (about 1300 Hz), about 2 cents at A6, about 6 cents at E7, and some readings at A7 come out an octave wrong, as high notes repeat every few samples. Decided not to fix the accuracy for now (but `MAX_FREQUENCY` was raised to 2100 Hz, as above that notes were read an octave low): notes that high are mainly played by advanced players, who are unlikely to use this tuner, and E6 is good enough. If it is needed later, the likely fix is to measure across several repeats of the note (a later peak in `detectPitch()`) and divide by the number of repeats.
