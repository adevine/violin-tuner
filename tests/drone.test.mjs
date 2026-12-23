// The drone in the Play along tab

import { test } from 'node:test';
import { openBrowser, sleep } from './helpers.mjs';

const KEY_NAMES = { '-7': 'A♭', '-6': 'E♭', '-5': 'B♭', '-4': 'F', '-3': 'C', '-2': 'G', '-1': 'D', 0: 'A', 1: 'E', 2: 'B', 3: 'F♯', 4: 'C♯' };

test('the drone\'s notes', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes' });
    await page.click('#droneBtn');
    await page.checkEqual('it never asks for the microphone', await page.run(() => fakeSound.microphoneRequests), []);
    // let the dial listen to the drone
    await page.setSpeakersHeard(true);
    await page.click('#startBtn');

    // the violin's notes are G3 to F♯4, and the others' C3 to B3
    for (const [instrument, intonation, lowest, highest] of [
        ['violin', 'just', 440 * 4 / 9, 371.3], ['viola', 'pythagorean', 440 * 8 / 27, 247.6], ['cello', 'equal', 130.8, 247]
    ]) {
        const problems = [];
        for (const [key, name] of Object.entries(KEY_NAMES)) {
            const heading = await page.run((instrument, intonation, key) => {
                selectInstrument(instrument);
                selectIntonation(intonation);
                selectKey(key);
                return document.getElementById('droneHeading').textContent;
            }, instrument, intonation, Number(key));
            const cents = await page.cents();
            const [note, frequency] = [await page.text('#noteName'), await page.run(() => droneNote().frequency)];
            const isRight = heading === `Drone on ${note}` && note.startsWith(name) && Math.abs(cents) <= 1
                && frequency > lowest - 0.1 && frequency < highest + 0.1;
            if (!isRight) {
                problems.push({ key: name, heading, note, details: await page.text('#details'), frequency });
            }
        }
        await page.checkEqual(`${instrument}, ${intonation}: the dial hears the right note in every key`, problems, []);
    }
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('playing, stopping and the volume', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes' });
    const level = () => page.run(() => fakeSound.speakersLevel());
    await page.click('#droneBtn');
    await page.checkEqual('the button becomes a stop button', await page.text('#droneBtn'), 'Stop');
    await page.checkEqual('there is no warning while the dial is off', await page.isShown('#droneWarning'), false);
    await page.click('#startBtn');
    await page.checkEqual('there is one while it is on', await page.isShown('#droneWarning'), true);

    await page.choose('#droneSlider', 100);
    await sleep(1200);
    const loud = await level();
    await page.choose('#droneSlider', 50);
    await sleep(1200);
    const half = await level();
    await page.check('the slider changes the volume', loud > 0.1 && Math.abs(half / loud - 0.25) < 0.05, { loud, half });

    await page.click('#droneBtn');
    await page.checkEqual('stopping it', [await page.text('#droneBtn'), await page.isShown('#droneWarning')], ['Play', false]);
    await page.run(() => { for (let i = 0; i < 3; i++) toggleDrone(); });
    await sleep(500);
    await page.checkEqual('clicking quickly', await page.run(() => droneContext.state), 'running');
    await page.openTab('Tune');
    await page.checkEqual('opening the Tune tab stops it', await page.run(() => droneContext), null);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
