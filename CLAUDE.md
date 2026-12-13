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

### Planned: Any note mode (discussed 2026-12-12, not started)

Goal: besides tuning open strings, detect any note played and show how far it is from in tune, in a chosen intonation system.

Decided:

- Open strings mode stays exactly as it is, always tuned to pure fifths, whatever intonation system is chosen for Any note mode.
- Any note mode offers three intonation systems: Equal temperament, Pythagorean and Just. Equal temperament is the default for now, set by a single constant in the JavaScript (e.g. `DEFAULT_INTONATION`) so it is a one line change.
- Vibrato averaging (smoothing over about 0.4 seconds so the needle settles on the center of the vibrato) is a setting, off by default.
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
- The shown note only changes once the pitch is clearly past halfway to the next note (about 65 cents), to stop it flickering between neighbors.
- Build order, one commit each: Any note mode with equal temperament, then Pythagorean, then Just.

Possible later additions:

- An equal temperament option for Open strings mode, for matching a piano.
- Playing a tonic drone (see the reference tone idea in Next steps), to go with Just mode.
- Checking double stops, which would need hearing two notes at once (much harder), or a workaround such as picking the lower note and then playing the upper one.
- A hybrid Just option where notes named like an open string always use the open string's pitch.

### Next steps

- Any note mode (see the plan above).
- Metronome.
- Possibly: a setting for the reference pitch (e.g. 442 Hz), and playing a reference tone.

### Decisions

- High notes (2026-12-12): detecting any note (not just open strings) is being planned. Tested with `MAX_FREQUENCY` raised to 4200 Hz, `detectPitch()` is within 1 cent up to E6 (about 1300 Hz), about 2 cents at A6, about 6 cents at E7, and some readings at A7 come out an octave wrong, as high notes repeat every few samples. Decided not to fix this for now: notes that high are mainly played by advanced players, who are unlikely to use this tuner, and E6 is good enough. If it is needed later, the likely fix is to measure across several repeats of the note (a later peak in `detectPitch()`) and divide by the number of repeats.
