# Tests

These tests open Violin Tuner in a hidden copy of Chrome, and click, change settings and play notes to it like a user would. They need [Node](https://nodejs.org) 22 or later and Chrome, and nothing has to be installed with npm.

## Running them

Run these from the main folder of the repo.

All tests, which takes about 25 seconds:

    node --test

One file:

    node --test tests/metronome.test.mjs

Only the tests with a certain name (the names in `test("...")`):

    node --test --test-name-pattern="settings dialog"

Run them again whenever a file changes:

    node --test --watch

If Chrome isn't found, set the `CHROME_PATH` environment variable to where it is.

## What's tested

| File | What it covers |
| --- | --- |
| pitch-detection.test.mjs | Hearing the right note: computer-made notes from C2 to C7, silence and noise, and recordings of a violin, also when very quiet. Doesn't need Chrome |
| tune.test.mjs | The Tune tab: the string buttons, the dial, each instrument, and starting and stopping the microphone |
| play-along.test.mjs | The dial in the Play along tab: the intonation systems, the note names, and the key |
| metronome.test.mjs | The clicks, the tempo, and whether the clicks disturb the dial |
| reference-pitch.test.mjs | The reference pitch, and whether the strings, the dial and the drone all follow it |
| drone.test.mjs | The drone's notes in each intonation system, and its volume |
| settings.test.mjs | The settings dialog, and what the page remembers |
| layout.test.mjs | The ? button, and whether the page fits on every screen size |
| audio-session.test.mjs | Telling iPhones and iPads what kind of sound the page plays, so silent mode doesn't mute it |
| screen.test.mjs | Keeping the screen on |
| app.test.mjs | Installing the page as an app, and using it offline |
| safari.test.mjs | The sound in Safari's engine. Needs a Mac with Apple's command line tools, and is skipped otherwise |

The other files are shared code (helpers.mjs), a small program that opens the page in Safari's engine (safari-page.swift), and short recordings of a real violin (recordings). Some recordings are of notes that are hard to hear correctly, such as an A played while the D string is still ringing.

## Good to know

- The tests make no sound and don't use your microphone. The page gets a fake microphone, which hears the recordings and tones that the tests play, and the sound for the speakers goes to a meter instead.
- They use their own empty browser profile, so they never touch your settings.
- They can't check real speakers, microphones or iPhones (e.g. silent mode), so try those by hand after changing anything related to them.
- Very rarely, Chrome gets stuck on a Mac when it starts. The test then fails after about 20 seconds, with a message to run it again.
- This folder is listed in _config.yml, so it isn't published to the website.
