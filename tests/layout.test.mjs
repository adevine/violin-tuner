// The header, the instructions, and whether everything fits on every screen size

import { test } from 'node:test';
import { openBrowser } from './helpers.mjs';

test('the ? button', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    const state = async () => [await page.isShown('#instructions'), await page.run(() => document.getElementById('helpBtn').ariaExpanded)];
    await page.checkEqual('the instructions are hidden at first', await state(), [false, 'false']);
    await page.click('#helpBtn');
    await page.checkEqual('clicking it shows them', await state(), [true, 'true']);
    await page.click('#helpBtn');
    await page.checkEqual('clicking it again hides them', await state(), [false, 'false']);
});

test('the page fits on every screen size', async t => {
    const page = await openBrowser(t);
    for (const mode of ['strings', 'notes']) {
        // the longest name of an intonation system, a reference pitch above the dial, and the most dots
        await page.openWith({ mode, intonation: 'pythagorean', referencePitch: 442, beatsPerBar: 6 });
        const problems = [];
        for (const width of [320, 360, 375, 393, 430, 501, 600, 768, 1000, 1400]) {
            await page.setSize(width, 800);
            const problem = await page.run(() => {
                // (the line above the dial may take up two lines on phones smaller than an iPhone SE)
                const box = selector => document.querySelector(selector).getBoundingClientRect();
                const card = box('#card');
                const sticksOut = [...document.querySelectorAll('#card :is(button, select, input, svg)')]
                    .filter(element => element.checkVisibility())
                    .find(element => element.getBoundingClientRect().right > card.right || element.getBoundingClientRect().left < card.left);
                if (sticksOut) return `${sticksOut.id || sticksOut.className} sticks out of the card`;
                if (document.documentElement.scrollWidth > innerWidth) return 'wider than the screen';
                if (box('h1').height > 45) return 'the heading takes up two lines';
                if (box('h1').right > box('#helpBtn').left || box('#helpBtn').right > box('#settingsBtn').left) return 'the header overlaps';
                if (box('#settingsSummary').height > (innerWidth < 375 ? 50 : 40)) return 'the line above the dial takes up too many lines';
                return null;
            });
            if (problem) {
                problems.push(`${width}: ${problem}`);
            }
        }
        await page.checkEqual(mode === 'strings' ? 'Tune' : 'Play along', problems, []);
    }
});

test('on a phone', async t => {
    const page = await openBrowser(t);
    await page.setSize(393, 660); // about what an iPhone 16 has left between the browser's own bars
    const cardBottom = () => page.run(() => document.getElementById('card').getBoundingClientRect().bottom);
    const rows = selector => page.run(selector => new Set([...document.querySelectorAll(selector)].map(({ offsetTop }) => offsetTop)).size, selector);

    await page.openWith();
    await page.check('Tune fits without scrolling', await cardBottom() <= 660, await cardBottom());
    await page.checkEqual('the strings are in one row', await rows('.string-btn'), 1);
    await page.click('#settingsBtn');
    await page.checkEqual('the intonation systems are in one row', await rows('.intonation-btn'), 1);
    await page.openWith({ mode: 'notes' });
    await page.check('Play along fits without scrolling', await cardBottom() <= 660, await cardBottom());
});
