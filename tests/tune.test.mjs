// The Tune tab, and starting and stopping the microphone

import { test } from 'node:test';
import { openBrowser } from './helpers.mjs';

test('tuning the open strings', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    await page.click('#startBtn');
    for (const [recording, note] of [['g', 'G'], ['d', 'D'], ['a', 'A'], ['e', 'E']]) {
        await page.playRecording(recording);
        await page.waitForNote(note);
        await page.checkEqual(`a recording of the open ${note}: the dial stays on it`, await page.notesShown(), [note]);
        await page.check('it is in tune', Math.abs(await page.cents()) <= 5, await page.text('#details'));
        await page.checkEqual('its button is highlighted', await page.text('.string-btn.heard'), await page.text(`[data-string="${note}"]`));
    }

    await page.playTone(440 * 2 ** (-20 / 1200));
    await page.waitForNote('A');
    await page.waitFor(() => document.getElementById('hint').textContent === 'Flat - tune up');
    await page.checkEqual('a flat A', await page.cents(), -20);
    await page.playTone(440 * 2 ** (20 / 1200));
    await page.waitFor(() => document.getElementById('hint').textContent === 'Sharp - tune down');
    await page.checkEqual('a sharp A', await page.cents(), 20);

    await page.click('[data-string="D"]');
    await page.waitForNote('D');
    await page.checkEqual('with the D string chosen, the A is compared to it', await page.notesShown(), ['D']);

    await page.playNothing();
    await page.waitForNote('-');
    await page.checkEqual('the dial rests when nothing is played', await page.text('#hint'), 'Listening... play an open string');
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('the open strings of each instrument', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    const strings = () => page.run(() => [...document.querySelectorAll('.string-btn small')].map(({ textContent }) => textContent.trim()));
    // pure fifths from A = 440 Hz
    await page.checkEqual('violin', await strings(), ['', '195.6 Hz', '293.3 Hz', '440.0 Hz', '660.0 Hz']);
    await page.changeSetting('[data-instrument="viola"]');
    await page.checkEqual('viola', await strings(), ['', '130.4 Hz', '195.6 Hz', '293.3 Hz', '440.0 Hz']);
    await page.changeSetting('[data-instrument="cello"]');
    await page.checkEqual('cello', await strings(), ['', '65.2 Hz', '97.8 Hz', '146.7 Hz', '220.0 Hz']);

    await page.click('#startBtn');
    await page.playTone(440 * 4 / 27);
    await page.waitForNote('C');
    await page.checkEqual('the cello\'s lowest string can be tuned', await page.notesShown(), ['C']);
});

test('starting and stopping the microphone', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    await page.click('#startBtn');
    await page.checkEqual('the button becomes a stop button', await page.text('#startBtn'), 'Stop listening');
    // these are made for voices, and distort instruments
    await page.checkEqual('the browser is asked not to change the sound', await page.run(() => fakeSound.microphoneRequests),
        [{ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }]);
    await page.playTone(440);
    await page.waitForNote('A');
    await page.openTab('Play along');
    await page.waitForNote('A4');
    await page.check('it keeps listening in the other tab', true);
    await page.click('#startBtn');
    await page.checkEqual('stopping it', await page.run(() => [audioContext, microphoneStream]), [null, null]);
    await page.checkEqual('the dial is reset', await page.text('#noteName'), '-');

    await page.run(() => { fakeSound.isMicrophoneBlocked = true; });
    await page.click('#startBtn');
    await page.waitFor(() => document.getElementById('message').textContent !== '');
    await page.check('a blocked microphone is explained', /access was blocked/.test(await page.text('#message')));
    await page.checkEqual('and it can be started again', await page.text('#startBtn'), 'Listen');
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
