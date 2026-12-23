// Installing the page as an app (manifest.webmanifest), and using it offline (service-worker.js)

import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { openBrowser, REPO_FOLDER } from './helpers.mjs';

// Opens the page, and waits until its service worker has saved copies of the app's files
async function openInstalledPage(page, savedData = {}) {
    await page.openWith(savedData);
    await page.waitFor(() => navigator.serviceWorker.controller?.state === 'activated');
}

test('installing the page as an app', async t => {
    const page = await openBrowser(t);
    await openInstalledPage(page);
    await page.checkEqual('Chrome can install it', await page.installProblems(), []);

    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_FOLDER, 'manifest.webmanifest')));
    const icons = [...manifest.icons, { src: 'images/apple-touch-icon.png', sizes: '180x180' }];
    const actualSizes = await page.run(icons => Promise.all(icons.map(async ({ src }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return `${image.naturalWidth}x${image.naturalHeight}`;
    })), icons);
    await page.checkEqual('the icons have the right sizes', actualSizes, icons.map(({ sizes }) => sizes));

    const appleTitle = await page.run(() => document.querySelector('meta[name=apple-mobile-web-app-title]').content);
    await page.checkEqual('the name is the same on iPhones', appleTitle, manifest.short_name);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});

test('saved copies of the app\'s files', async t => {
    const page = await openBrowser(t);
    // caches are shared with the other apps, and ours used to be called "tuner"
    await page.goTo('/blank');
    await page.run(async () => {
        await caches.open('practiceRoulette');
        await (await caches.open('tuner')).put('/', new Response('very old version'));
    });
    await openInstalledPage(page);
    await page.checkEqual('only our old ones are deleted', await page.run(() => caches.keys()), ['practiceRoulette', 'violinTuner']);

    const missingFiles = await page.run(async () => {
        const manifest = await (await fetch('manifest.webmanifest')).json();
        const addresses = [
            location.href,
            ...[...document.querySelectorAll('link[href], script[src], img[src]')].map(({ href, src }) => href ?? src),
            ...manifest.icons.map(({ src }) => new URL(src, location).href)
        ];
        const saved = (await (await caches.open('violinTuner')).keys()).map(({ url }) => url);
        return addresses.filter(address => !saved.includes(address));
    });
    await page.checkEqual('every file the page uses is saved', missingFiles, []);

    // as if the page was changed on the server since the copy was saved
    await page.run(async () => (await caches.open('violinTuner')).put(location.href, new Response('old version')));
    await page.reload();
    await page.checkEqual('the newest page is shown when online', await page.text('h1'), 'String Instrument Tuner');
    await page.waitFor(async () => (await (await caches.match(location.href)).text()).includes('<h1>String Instrument Tuner</h1>'));
    await page.check('the saved copy is replaced by the newest page', true);
});

test('using the app offline', async t => {
    const page = await openBrowser(t);
    await openInstalledPage(page, { mode: 'notes' });
    page.goOffline();
    await page.reload();
    await page.click('#startBtn');
    await page.playTone(440);
    await page.waitForNote('A4');
    await page.check('the dial works', true);
    await page.click('#metronomeBtn');
    await page.waitFor(() => fakeSound.clicks.length > 2);
    await page.check('the metronome works', true);
    await page.click('#droneBtn');
    await page.waitFor(() => fakeSound.speakersLevel() > 0.05);
    await page.check('the drone works', true);
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
