// Keeping the screen on while something is playing or listening

import { test } from 'node:test';
import { openBrowser, sleep } from './helpers.mjs';

test('Chrome\'s real wake lock', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes' });
    await page.click('#metronomeBtn');
    await page.waitFor(() => wakeLock !== null && !wakeLock.released);
    await page.check('is held while the metronome plays', true);
    await page.click('#metronomeBtn');
    await page.checkEqual('and released afterwards', await page.run(() => wakeLock), null);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('when the screen is kept on', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes' });
    // A fake wake lock that takes a moment, can be refused, and is dropped when the user leaves the page, like the real one
    await page.run(() => {
        const locks = new Set();
        let visibility = 'visible';
        window.fakeScreen = {
            isRefused: false,
            lockCount: () => locks.size,
            setVisible(isVisible) {
                visibility = isVisible ? 'visible' : 'hidden';
                if (!isVisible) {
                    [...locks].forEach(lock => lock.release());
                }
                document.dispatchEvent(new Event('visibilitychange'));
            }
        };
        const request = async () => {
            await new Promise(resolve => setTimeout(resolve, 30));
            if (window.fakeScreen.isRefused) {
                throw new DOMException('Refused', 'NotAllowedError');
            }
            const lock = new EventTarget();
            lock.release = async () => {
                if (locks.delete(lock)) {
                    lock.dispatchEvent(new Event('release'));
                }
            };
            locks.add(lock);
            return lock;
        };
        Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
        Object.defineProperty(document, 'visibilityState', { get: () => visibility });
    });
    const lockCount = async () => {
        await sleep(100);
        return page.run(() => fakeScreen.lockCount());
    };

    await page.checkEqual('not at first', await lockCount(), 0);
    for (const [name, button] of [['the dial', '#startBtn'], ['the metronome', '#metronomeBtn'], ['the drone', '#droneBtn']]) {
        await page.click(button);
        const whileOn = await lockCount();
        await page.click(button);
        await page.checkEqual(`only while ${name} is on`, [whileOn, await lockCount()], [1, 0]);
    }

    await page.run(() => { toggleMetronome(); toggleDrone(); });
    await page.checkEqual('two at the same time only need one lock', await lockCount(), 1);
    await page.click('#metronomeBtn');
    await page.checkEqual('it stays on until both have stopped', await lockCount(), 1);
    await page.run(() => fakeScreen.setVisible(false));
    await page.checkEqual('not after leaving the page', await lockCount(), 0);
    await page.run(() => fakeScreen.setVisible(true));
    await page.checkEqual('again after coming back', await lockCount(), 1);
    await page.click('#droneBtn');
    await page.run(() => { toggleDrone(); toggleDrone(); });
    await page.checkEqual('not if it was stopped before the browser answered', await lockCount(), 0);

    await page.run(() => { fakeScreen.isRefused = true; });
    await page.click('#droneBtn');
    await page.checkEqual('if it is refused, the drone still plays', [await lockCount(), await page.text('#droneBtn')], [0, 'Stop']);
    await page.run(() => Object.defineProperty(navigator, 'wakeLock', { value: undefined }));
    await page.click('#metronomeBtn');
    await page.checkEqual('also in browsers without it', await page.text('#metronomeBtn'), 'Stop');
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
