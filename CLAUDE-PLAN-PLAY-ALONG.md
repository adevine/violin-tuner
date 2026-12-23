# Plan: the Play along tab, with a metronome and a drone

The page is split into two tabs by what the user is doing: **Tune** for tuning the open strings, and **Play along** for practicing with the dial, a metronome and a drone. The agreed mockup is `scratch/new-tabs-mockup.html` (git-ignored, open it with Live Server). It has a working metronome, drone and dial, and its options box at the bottom isn't part of the app.

When everything is finished, move the decisions worth keeping to CLAUDE-DECISIONS.md, and delete this file.

## Steps, one commit each

1. The tabs and the settings dialog, without the metronome and drone. Built, waiting for review.
2. The metronome.
3. The drone.

## Metronome

Decided:

- Tempo with - and + buttons, typing a number, and tapping. Beats per bar, with the first beat accented, and a row of dots showing the beat.
- Subdivisions (e.g. eighths and triplets). These aren't in the mockup yet.
- It can play at the same time as the drone and the dial. It doesn't need the microphone, so it must never ask for it.

To decide:

- Which subdivisions, and how to choose them without making the tab too busy.
- The tempo range (30 to 240 in the mockup), and whether to remember the tempo and beats in the browser.
- Whether the clicks disturb the dial, as the microphone hears them. If so, ignore the microphone briefly around each click, or change the sound of the click.

## Drone

Decided:

- It plays the key note, one of the 12 in the key picker, in an octave that suits the instrument. The key picker moves into the drone section, and is then always shown, also in equal temperament.
- Without headphones the dial can show the drone instead of the playing. That's fine, as the point of a drone is to tune to it by ear. A note about headphones is shown while the drone and the dial are both on.

To decide:

- The octaves. In the mockup: G3 to F♯4 for the violin, and C3 to B3 for the viola and cello, as phone speakers can barely play the cello's lowest octave.
- The sound of the drone.

## Both

- Opening the Tune tab stops them in the mockup, as it has no stop buttons for them. To confirm when building.
