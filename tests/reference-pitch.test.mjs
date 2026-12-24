// The reference pitch in the settings: the frequency of the A that everything is tuned from

import { test } from 'node:test';
import { openBrowser } from './helpers.mjs';

const strings = page => page.run(() => [...document.querySelectorAll('.string-btn small')].map(({ textContent }) => textContent.trim()));

test('the reference pitch in the Tune tab', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    const summary = async () => (await page.text('#settingsSummary')).replaceAll('\u00a0', ' '); // it has spaces that don't break
    await page.checkEqual('440 isn\'t mentioned above the dial', await summary(), 'Violin · Pure fifths');
    await page.click('[data-string="A"]');
    await page.choose('#referencePitchSelect', 442);
    await page.checkEqual('another one is', await summary(), 'Violin · Pure fifths · A = 442');
    await page.checkEqual('all strings change', await strings(page), ['', '196.4 Hz', '294.7 Hz', '442.0 Hz', '663.0 Hz']);
    await page.checkEqual('the chosen string stays chosen', [await page.text('.string-btn.selected'), await page.run(() => selectedString)], ['A442.0 Hz', 'A']);

    await page.click('#startBtn');
    await page.playTone(442);
    await page.waitForNote('A');
    await page.checkEqual('an A of 442 Hz is in tune', await page.cents(), 0);
    await page.choose('#referencePitchSelect', 440);
    await page.waitForNote('A');
    await page.checkEqual('until it is 440 again, while listening', await page.cents(), 8);

    await page.changeSetting('[data-instrument="cello"]');
    await page.choose('#referencePitchSelect', 415);
    await page.checkEqual('the cello\'s A is an octave lower', await strings(page), ['', '61.5 Hz', '92.2 Hz', '138.3 Hz', '207.5 Hz']);
    await page.playTone(415 * 4 / 27);
    await page.waitForNote('C');
    await page.checkEqual('its lowest string can be tuned', await page.cents(), 0);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('the reference pitch in the Play along tab', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes', referencePitch: 415 });
    await page.click('#startBtn');
    for (const [intonation, frequency] of [['equal', 415 * 2 ** (-5 / 12)], ['pythagorean', 415 * 3 / 4], ['just', 415 * 3 / 4]]) {
        await page.run(intonation => { selectIntonation(intonation); selectKey(1); }, intonation); // E
        await page.playTone(frequency);
        await page.waitForNote('E4');
        await page.checkEqual(`${intonation}: an E is in tune`, await page.cents(), 0);
    }
    await page.run(() => selectKey(-3)); // C, in which the open A and E are 21.5 cents sharp
    const help = await page.text('#openStringsHelp');
    await page.choose('#referencePitchSelect', 440);
    await page.checkEqual('the open strings are just as far out of tune in a key', await page.text('#openStringsHelp'), help);
    await page.check('which is explained', /21\.5 cents sharp/.test(help), help);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('the reference pitch of the drone', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes' });
    const problems = await page.run(() => {
        const problems = [];
        for (const name in INSTRUMENTS) {
            for (const system in INTONATIONS) {
                selectInstrument(name);
                selectIntonation(system);
                for (const fifths of KEY_FIFTHS) {
                    selectKey(fifths);
                    selectReferencePitch(440);
                    const usual = droneNote();
                    for (const frequency of REFERENCE_PITCHES) {
                        selectReferencePitch(frequency);
                        const note = droneNote();
                        if (note.name !== usual.name || Math.abs(note.frequency / usual.frequency - frequency / 440) > 1e-9) {
                            problems.push({ name, system, frequency, note, usual });
                        }
                    }
                }
            }
        }
        return problems;
    });
    await page.checkEqual('every note moves along with it, and stays in the same octave', problems, []);

    await page.run(() => { selectInstrument('violin'); selectIntonation('equal'); selectKey(0); selectReferencePitch(440); });
    await page.click('#droneBtn');
    await page.setSpeakersHeard(true);
    await page.click('#startBtn');
    await page.waitForNote('A3');
    await page.choose('#referencePitchSelect', 442);
    await page.waitForNote('A3');
    await page.checkEqual('changing it while the drone plays', await page.cents(), 0);
    await page.check('the drone plays the new pitch', /221\.0 Hz/.test(await page.text('#details')), await page.text('#details'));
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
