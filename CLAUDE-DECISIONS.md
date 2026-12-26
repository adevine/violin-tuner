# Violin Tuner - how things work, and why

Decisions that aren't obvious from the code, by feature. The ground rules are in [CLAUDE.md](CLAUDE.md), and the history is in git. Keep this up to date when a decision changes, but don't describe what the code already makes clear.

## Pitch detection

- `detectPitch()` in pitch-detection.js is our own McLeod Pitch Method, and stands alone, without depending on the page.
- Echo cancellation, noise suppression and automatic volume are turned off for the microphone, as they are made for voices and distort instruments.
- The two thresholds solve opposite problems, so don't change one without testing both cases:
    - `OCTAVE_THRESHOLD` (0.97): a muted violin's open G was read an octave high, as its fundamental is weak. The sound lined up about 0.92 as well at half the period as at the full period.
    - `PEAK_THRESHOLD` (0.9): raising this instead fixed the G, but made the open A read as A / 3 (146.7 Hz) when the D string rings faintly along with it.
- These were tuned with recordings of a real violin, kept in the git-ignored `scratch/` folder. Short clips of them are in `tests/recordings`, and the tests fail when either threshold is set to the other's value. The debug tool that downloaded raw microphone audio as a WAV file was removed again, but is in the git history.
- `MIN_VOLUME` was lowered from 0.005 to 0.001, as a violin had to be played very loudly for an iPhone to hear it. 0.002 was much better, but not enough. The recordings also had soft notes below 0.005. In their silent parts nothing was read even at 0.0005, so it can go lower if needed. The price is reacting more to other clear sounds, such as someone playing in the next room.
- A sound above `MAX_FREQUENCY` gives no reading. Before, it was read as a half, a third etc. of its pitch: the loud first beat of the metronome's high pitch (4500 Hz) showed as an F♯6 (1500 Hz) on a phone, once `MIN_VOLUME` was low enough to hear what was left of it after the filter. So periods that are too short have to be found first, and only then ruled out.
- Vibrato averaging was built and then removed. Someone checking their pitch is unlikely to be using vibrato, so it wasn't worth the extra option.

Known limitations:

- A fingered note an octave above an open string (e.g. G4) is read an octave low if that open string rings along at about 15 dB below it or louder. That is nearly impossible to tell apart from a muted open G.
- The A played straight after a loudly ringing D reads as a flat G for about 0.85 seconds.
- High notes: readings are within 1 cent up to E6 and about 2 cents at A6, but get worse above that, and can be an octave wrong around A7. `MAX_FREQUENCY` is 2100 Hz (about C7). Not fixed, as players reaching those notes are unlikely to use this tuner. If it's needed later, measure across several repeats of the note and divide.

## Tune tab

- The strings are always tuned in pure fifths from the A, whatever intonation system is chosen for the Play along tab. This can be confusing, so the line above the dial says "Pure fifths" in this tab, and the settings explain it.
- There's no reference tone to tune to by ear, as the drone in the Play along tab already does nearly the same, and it would add more to the interface.
- In the code, the tabs are called `strings` (Tune) and `notes` (Play along), see `selectMode()`.

## Reference pitch

- One setting for both tabs and the drone: the frequency of A4, from 430 to 450 Hz, or 415 for baroque music. It's in the settings, as most people never change it or set it once.
- The line above the dial only mentions it when it isn't 440, so that nobody tunes to the wrong A by accident.
- Everything else is stored relative to the A, so only `openStrings()`, `nearestNote()` and `droneNote()` use it. `lowestDrone` in `INSTRUMENTS` is meant for A = 440 and doesn't move with it, or a low A would make some drone notes jump up an octave.
- The cello's `minFrequency` was lowered from 50 to 45 Hz for this, as a pure tone is only heard from about 1.25 times that, and its C string is 61.5 Hz at A = 415.

## Play along tab and its intonation systems

- Equal temperament is the default, set by `DEFAULT_INTONATION`. Strings tuned in pure fifths read slightly off in it (G -3.9, D -2.0, E +2.0 cents, and the viola's and cello's C -5.9 cents, which shows as out of tune). This is correct.
- Notes are identified by their number of fifths above A, not by semitones, as in Pythagorean D♯ and E♭ are different pitches (23.5 cents apart).
- So Pythagorean needs a key, just like Just does, to know which of the two is meant. A key's 12 notes run from 5 fifths below the key note to 6 above it. That covers major and all the minor scales, the raised 4th and the lowered 2nd, so major and minor keys share one entry in the key picker.
- The key note is always tuned in pure fifths from A, as violinists tune key notes so that the open strings ring. So with G, D, A or E as the key, it matches the open string exactly.
- In equal temperament the key doesn't change the pitches, only the note names (e.g. G♯ in D, but A♭ in E♭). So the key picker is always shown and always does something for the dial, although the drone needs it in every intonation system.
- The key picker is above the dial, next to the intonation. In the drone section it looked like it only mattered for the drone, while in Pythagorean and Just it decides what is in tune.
- Just intonation accepts the syntonic comma. An open string that is the key's 3rd, 6th or 7th reads 21.5 cents off, e.g. the open A and E in C. This is correct: the player should use a fingered note there, and a note under the dial says so.
- Just measures every note from the key note, as when practicing against a drone. It doesn't check double stops, where the upper note is tuned to the lower one instead, as the tuner only hears one note at a time.

## Metronome

- It has its own Web Audio context, separate from the tuner's, so it works without the microphone and never asks for it.
- Clicks are planned slightly ahead in the audio context's own time, as timers aren't exact enough for a steady beat. Clicks that are already late are skipped, or a tab that was slowed down in the background would play them all at once.
- It stops when the Tune tab is opened, as it has no Stop button there.
- The microphone hears the clicks, and the dial can mistake them for notes. So there's a "Metronome pitch" setting:
    - Low (1000 and 1600 Hz) is the default, as it sounds nicer. While it plays and the dial is listening, a warning suggests headphones or the high pitch.
    - High is filtered out before it reaches the dial. The first beat isn't higher than the others, but louder and longer, as anything higher is too piercing.
- The high pitch depends on the instrument, as 4500 Hz is piercing, and only the violin needs it that high (5000 Hz was even worse). It's 3000 Hz for the viola and 2500 Hz for the cello. In a simulation, 2800 and 2200 Hz gave clearly more wrong readings over quiet notes. It was never made lower than the instrument instead, as phone speakers can barely play that, and it's too close to the lowest string to filter out.
- The dial's range is the same for every instrument, so high notes on a viola or cello still work with the high pitch. Only very quiet ones are lost, above about 1400 Hz on the cello.
- The filter for the high pitch is only used while it's playing. Its settings depend on each other: at 3500 Hz instead of 2600 Hz (for clicks of 4500 Hz) it let loud clicks through, and without the extra volume after it, quiet notes were no longer heard.
- Tested by mixing the clicks with recordings of a violin: no wrong notes with the high pitch, also with sixteenths at 120 bpm. There are no recordings of a viola or cello, so those were only tested with computer-made notes.
- Ignoring the microphone around each click doesn't work instead. A reading needs 93 milliseconds of sound, so with fast sixteenths there would be no readings at all.

## Drone

- It plays the key note, tuned as in the chosen intonation system, so in Just the dial and the drone always agree.
- It has its own Web Audio context, never asks for the microphone, and stops when the Tune tab is opened, all like the metronome.
- The violin's notes are G3 to F♯4. The viola's and the cello's are C3 to B3, as phone speakers can barely play the cello's lowest octave.
- The sound is made without sound files. The pitch is completely steady, with no chorus or vibrato, so that the beats against an out of tune note are easy to hear. Only the volume moves a little.
- Without headphones the dial can show the drone instead of the playing. This isn't filtered out, as the point of a drone is to tune to it by ear. A warning is shown while both are on.

## Sound on iPhones and iPads

- iPhones and iPads mute Web Audio in silent mode, unlike videos and audio files. So the page tells Safari that playing sound is what it's for, with `navigator.audioSession.type` (see `updateAudioSession()`). Before this, the metronome and drone were silent on a phone in silent mode until Listen was pressed.
- It has to be `play-and-record` before the page asks for the microphone, as Safari refuses the microphone in `playback`.
- It never goes back to `auto`, as silent mode would then cut off the drone's fade-out with a click.
- Music from other apps probably pauses when the metronome or drone starts. That's fine, as someone playing along with a track doesn't also need a metronome or drone.
- Silent mode can only be tested on a real iPhone. Close Safari completely first, as it can stay in the microphone's mode, which isn't muted.

## Keeping the screen on

- The screen stays on while the dial, metronome or drone is on, using the browser's Screen Wake Lock. The browser drops it when the user leaves the page, so it's requested again when they come back.
- It can be refused (e.g. when the battery is low), and older browsers don't have it. Then the screen just turns off as usual, without a message, as nothing else depends on it.

## Installable app (PWA)

- The service worker is network first, so new pushes reach people straight away, with no version numbers to update. Saved copies are only used offline.
- The cache was renamed from `tuner` to `violinTuner`, and the service worker deletes the old one. That can be removed once everyone has likely opened the page again.
- images/icon.svg is the source of the icon. The PNGs (512, 192 and, for iPhones and iPads, 180 pixels) are rendered from it with macOS Quick Look (`qlmanage -t -s <size>`). Re-render them if it changes. Keep the drawing within the central safe circle, as some systems crop icons to a circle.
- iPhones and iPads don't offer to install the app. Users have to choose Share, then "Add to Home Screen".

## Look of the page

- The tabs are split by what the user is doing, not by feature, as the dial, the metronome and the drone are all used together when practicing. One tab per feature would mean switching back and forth.
- The instrument and the intonation system are rarely changed, so they are in the settings (the gear button). The line above the dial shows the current ones, and opens the settings too.
- Solid buttons start and stop things, and outlined buttons change things. In the Play along tab, Listen is outlined too, as the dial is optional there.
- The Play along tab has a smaller dial, to leave room for the metronome and drone on a phone screen.
- The `?` button is next to the heading, as in Practice Roulette, and the gear is on the right, where people expect settings.
- The heading is "String Instrument Tuner", as it also tunes violas and cellos, but the tab title stays "Violin Tuner" to match the URL.
- The dial should fit on a phone screen without scrolling, so the instructions are behind the `?` button in the header.
- Each row of buttons should fit on one line on an iPhone 16 (393 pixels wide). The buttons are narrow enough for that everywhere, so there are no phone-only rules. This is also why the button says "Equal temp.".
