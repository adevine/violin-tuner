// The dial in the Play along tab: the intonation systems and the key. The metronome and the drone have their own files.

import { test } from 'node:test';
import { openBrowser } from './helpers.mjs';

// key notes, as numbers of fifths above A
const C = -3, D = -1, E_FLAT = -6, E = 1, A = 0;

test('checking the intonation of any note', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', intonation: 'just', key: D });
    await page.click('#startBtn');
    for (const [recording, note] of [['third-finger-g', 'G4'], ['third-finger-d', 'D5']]) {
        await page.playRecording(recording);
        await page.waitForNote(note);
        await page.checkEqual(`a recording of ${note}: the dial stays on it`, await page.notesShown(), [note]);
    }

    // [intonation system, key, the played frequency, the note it should show, cents from in tune]
    const checks = [
        ['equal', D, 440 * 2 ** (4 / 12), 'C♯5', 0],
        ['equal', D, 440 * 2 / 3, 'D4', -2], // an open string, tuned in pure fifths
        ['pythagorean', A, 440 * 243 / 128, 'G♯5', 0],
        ['pythagorean', E_FLAT, 440 * 243 / 128, 'A♭5', 23],
        ['just', D, 440 * 2 / 3 * 5 / 4, 'F♯4', 0],
        ['just', C, 440, 'A4', 22],
        ['just', C, 440 * 3 / 2, 'E5', 22]
    ];
    for (const [intonation, key, frequency, note, cents] of checks) {
        await page.run((intonation, key) => { selectIntonation(intonation); selectKey(key); }, intonation, key);
        await page.playTone(frequency);
        await page.waitForNote(note);
        await page.check(`${intonation}, key ${await page.run(() => noteNameByFifths(key))}: ${frequency.toFixed(1)} Hz is ${note}, ${cents} cents off`,
            Math.abs(await page.cents() - cents) <= 1, await page.text('#details'));
    }
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('note names in equal temperament follow the key', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', intonation: 'equal' });
    await page.click('#startBtn');
    await page.playTone(440 * 2 ** (-1 / 12));
    for (const [key, note] of [[D, 'G♯4'], [E_FLAT, 'A♭4'], [E, 'G♯4']]) {
        await page.choose('#keySelect', key);
        await page.waitForNote(note);
        await page.checkEqual(`in ${await page.run(() => noteNameByFifths(key))}`, await page.notesShown(), [note]);
    }
});

test('the key picker and the line above the dial', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    await page.checkEqual('Tune is always in pure fifths', await page.text('#settingsSummary'), 'Violin · Pure fifths');
    await page.checkEqual('it has no key', await page.isShown('#keySelect'), false);
    await page.openTab('Play along');
    for (const [intonation, label] of [['equal', 'Equal temp.'], ['pythagorean', 'Pythagorean'], ['just', 'Just']]) {
        await page.changeSetting(`[data-intonation="${intonation}"]`);
        await page.checkEqual(intonation, [await page.text('#settingsSummary'), await page.isShown('#keySelect')], [`Violin · ${label}`, true]);
    }

    await page.choose('#keySelect', C);
    await page.checkEqual('Just in C warns about the open A and E', await page.text('#openStringsHelp'),
        'In the key of C, the open A and E strings are 21.5 cents sharp, so use a fingered note instead.');
    await page.choose('#keySelect', A);
    await page.checkEqual('Just in A warns about the open G', await page.text('#openStringsHelp'),
        'In the key of A, the open G string is 21.5 cents flat, so use a fingered note instead.');
    await page.choose('#keySelect', D);
    await page.checkEqual('Just in D has no warning', await page.text('#openStringsHelp'), '');
});
