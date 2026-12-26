// The metronome in the Play along tab

import { test } from 'node:test';
import { openBrowser, sleep } from './helpers.mjs';

const clicks = page => page.run(() => fakeSound.clicks);

test('the clicks', async t => {
    const page = await openBrowser(t);
    for (const [tempo, beatsPerBar, subdivision] of [[120, 3, 1], [90, 4, 3], [240, 4, 4]]) {
        await page.openWith({ mode: 'notes', tempo, beatsPerBar, subdivision });
        await page.click('#metronomeBtn');
        await sleep(2200);
        await page.click('#metronomeBtn');
        const planned = await clicks(page);
        const interval = 60 / tempo / subdivision;
        // the number of each click, counted from the first one. If this computer is very busy, some may be skipped.
        const numbers = planned.map(({ time }) => (time - planned[0].time) / interval);
        const name = `${tempo} bpm, ${beatsPerBar} beats, ${subdivision} per beat`;
        await page.check(`${name}: exactly on time`, planned.length > 2 / interval * 0.7 && numbers.every((number, index) =>
            Math.abs(number - Math.round(number)) < 0.0001 && (index === 0 || number > numbers[index - 1] + 0.5)), numbers);
        await page.check('none are planned too late', planned.every(({ time, plannedAt }) => time >= plannedAt));
        await page.check('the first beat of each bar is higher', planned.every(({ frequency }, index) =>
            (frequency === 1600) === (Math.round(numbers[index]) % (beatsPerBar * subdivision) === 0)), planned);
    }
    await page.checkEqual('it never asks for the microphone', await page.run(() => fakeSound.microphoneRequests), []);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('playing and stopping', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', tempo: 180, beatsPerBar: 4 });
    const litDot = () => page.run(() => [...document.querySelectorAll('.beat-dot')].findIndex(dot => dot.classList.contains('on')));
    await page.click('#metronomeBtn');
    const lit = new Set();
    for (let i = 0; i < 45; i++) {
        lit.add(await litDot());
        await sleep(40);
    }
    await page.checkEqual('the dots light up', [0, 1, 2, 3].filter(beat => !lit.has(beat)), []);

    await page.run(() => { // all at once, so that no click of the old bar is planned in between
        fakeSound.clicks.length = 0;
        const select = document.getElementById('beatsSelect');
        select.value = 2;
        select.dispatchEvent(new Event('change'));
    });
    await page.waitFor(() => fakeSound.clicks.length > 0);
    await page.checkEqual('changing the beats starts a new bar', (await clicks(page))[0].frequency, 1600);

    // as when the browser slows down a tab in the background
    await page.run(() => {
        fakeSound.clicks.length = 0;
        const end = Date.now() + 1500;
        while (Date.now() < end) {}
    });
    await sleep(300);
    const afterPause = await clicks(page);
    await page.check('missed clicks are skipped, instead of all played at once',
        afterPause.length > 0 && afterPause.length <= 3 && afterPause.every(({ time, plannedAt }) => time >= plannedAt), afterPause);

    await page.click('#metronomeBtn');
    await page.checkEqual('stopping it', [await page.text('#metronomeBtn'), await page.run(() => metronomeContext), await litDot()], ['Play', null, -1]);
    await page.click('#metronomeBtn');
    await page.openTab('Tune');
    await page.checkEqual('opening the Tune tab stops it', await page.run(() => metronomeContext), null);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('the tempo', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', tempo: 100 });
    const tempo = () => page.run(() => [tempo, Number(document.getElementById('tempoInput').value)]);
    await page.click('#fasterBtn');
    await page.click('#fasterBtn');
    await page.click('#slowerBtn');
    await page.checkEqual('- and +', await tempo(), [101, 101]);

    await page.click('#fasterBtn', { holdFor: 900 });
    const [afterHolding] = await tempo();
    await page.check('holding + keeps going', afterHolding >= 103, afterHolding);
    await sleep(300);
    await page.checkEqual('until it is released', (await tempo())[0], afterHolding);

    for (const [typed, expected] of [[500, 240], [1, 30], ['', 30], [72.4, 72]]) {
        await page.choose('#tempoInput', typed);
        await page.checkEqual(`typing "${typed}"`, await tempo(), [expected, expected]);
    }

    // tap at exactly 150 beats per minute, by setting the clock
    await page.run(() => {
        let now = performance.now();
        performance.now = () => now;
        for (let i = 0; i < 4; i++) {
            document.getElementById('tapBtn').click();
            now += 400;
        }
    });
    await page.checkEqual('tapping', await tempo(), [150, 150]);
});

test('the metronome and the dial together', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', tempo: 120, subdivision: 4, metronomePitch: 'high' });
    await page.setSpeakersHeard(1); // so the microphone hears the clicks
    await page.click('#startBtn');
    await page.click('#metronomeBtn');
    await sleep(500);
    await page.checkEqual('high pitch, very loud, with nobody playing: the dial rests', await page.notesShown(), ['-']);
    await page.setSpeakersHeard(0.3);
    for (const [recording, note] of [['d', 'D4'], ['e', 'E5'], ['third-finger-g', 'G4']]) {
        await page.playRecording(recording);
        await page.waitForNote(note);
        await page.checkEqual(`high pitch, with a recording of ${note}: the dial stays on it`, await page.notesShown(), [note]);
    }
    await page.checkEqual('there is no warning', await page.isShown('#metronomeWarning'), false);

    await page.playNothing();
    await page.run(() => selectMetronomePitch('low'));
    await page.waitFor(() => document.getElementById('noteName').textContent !== '-');
    await page.check('low pitch: the dial does pick it up', true);
    await page.checkEqual('so there is a warning', await page.isShown('#metronomeWarning'), true);
    await page.click('#metronomeWarning .link-btn');
    await page.checkEqual('which opens the settings', await page.isShown('#settingsDialog'), true);
    await page.click('#closeSettingsBtn');
    await page.click('#startBtn');
    await page.checkEqual('the warning goes away when the dial is off', await page.isShown('#metronomeWarning'), false);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('the high pitch of each instrument', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', tempo: 120, subdivision: 4, metronomePitch: 'high' });
    await page.click('#startBtn');
    await page.click('#metronomeBtn');
    // switch between the instruments while the metronome and the dial are on. The notes are [name, frequency].
    for (const [instrument, frequency, notes] of [
        ['cello', 2500, [['C3', 130.81], ['B5', 987.77], ['E6', 1318.51]]],
        ['viola', 3000, [['C4', 261.63], ['E6', 1318.51]]],
        ['violin', 4500, [['G3', 196], ['E6', 1318.51]]]
    ]) {
        await page.playNothing();
        await page.setSpeakersHeard(1);
        await page.run(instrument => selectInstrument(instrument), instrument);
        await sleep(300); // after any clicks that were already planned
        await page.waitForNote('-'); // the dial holds the last note for a moment
        await page.run(() => { fakeSound.clicks.length = 0; });
        await page.checkEqual(`${instrument}, very loud, with nobody playing: the dial rests`, await page.notesShown(), ['-']);
        await page.checkEqual(`${instrument}: every click is ${frequency} Hz`,
            [...new Set((await clicks(page)).map(click => click.frequency))], [frequency]);
        // the dial alone can't show whether the filter works, as it also ignores sounds that are too high, and smooths over
        // wrong readings. So measure how much of the clicks gets through the filter.
        const heard = await page.run(frequency => clickFilters.filter(filter => filter instanceof BiquadFilterNode)
            .reduce((level, filter) => {
                const response = new Float32Array(1);
                filter.getFrequencyResponse(new Float32Array([frequency]), response, new Float32Array(1));
                return level * response[0];
            }, 1), frequency);
        await page.check(`${instrument}: the filter removes the clicks`, heard < 0.02, heard);
        await page.setSpeakersHeard(0.3);
        for (const [name, noteFrequency] of notes) {
            await page.playTone(noteFrequency);
            await page.waitForNote(name);
            await page.checkEqual(`${instrument}, playing ${name}: the dial stays on it`, await page.notesShown(), [name]);
        }
    }
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
