# Plan: the Play along tab, with a metronome and a drone

The page is split into two tabs by what the user is doing: **Tune** for tuning the open strings, and **Play along** for practicing with the dial, a metronome and a drone. The agreed mockup is `scratch/new-tabs-mockup.html` (git-ignored, open it with Live Server). The drone in it works, and its options box at the bottom isn't part of the app.

When everything is finished, move the decisions worth keeping to CLAUDE-DECISIONS.md, and delete this file.

## Steps, one commit each

1. The tabs and the settings dialog, without the metronome and drone. Done (2026-12-23).
2. The metronome. Done (2026-12-23), see [CLAUDE-DECISIONS.md](CLAUDE-DECISIONS.md).
3. The drone.

## Drone

Decided:

- It plays the key note, one of the 12 in the key picker, in an octave that suits the instrument. The key picker moves into the drone section, and is then always shown, also in equal temperament.
- Without headphones the dial can show the drone instead of the playing. That's fine, as the point of a drone is to tune to it by ear. A note about headphones is shown while the drone and the dial are both on.
- Like the metronome, it should stop when the Tune tab is opened, and never ask for the microphone.

To decide:

- The octaves. In the mockup: G3 to F♯4 for the violin, and C3 to B3 for the viola and cello, as phone speakers can barely play the cello's lowest octave.
- The sound of the drone.
