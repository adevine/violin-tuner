// The settings dialog, and what is remembered in the browser

import { test } from 'node:test';
import { openBrowser } from './helpers.mjs';

const getState = page => page.run(() =>
    ({ mode, instrument, referencePitch, intonation, key, tempo, beatsPerBar, subdivision, metronomePitch, droneVolume: droneSliderPosition }));

const DEFAULTS = {
    mode: 'strings', instrument: 'violin', referencePitch: 440, intonation: 'equal', key: -1,
    tempo: 92, beatsPerBar: 4, subdivision: 1, metronomePitch: 'low', droneVolume: 60
};

test('the settings dialog', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    for (const button of ['#settingsBtn', '#settingsSummary']) {
        await page.click(button);
        await page.checkEqual(`${button} opens it`, await page.isShown('#settingsDialog'), true);
        await page.click('#closeSettingsBtn');
        await page.checkEqual('Done closes it', await page.isShown('#settingsDialog'), false);
    }
    await page.click('#settingsBtn');
    await page.click('#settingsHeading');
    await page.checkEqual('clicking inside it doesn\'t close it', await page.isShown('#settingsDialog'), true);
    await page.pressMouse({ x: 5, y: 5 });
    await page.releaseMouse({ x: 5, y: 5 });
    await page.waitFor(() => !document.getElementById('settingsDialog').open);
    await page.check('clicking outside it does', true);
});

test('everything is remembered', async t => {
    const page = await openBrowser(t);
    await page.openWith();
    await page.checkEqual('the defaults', await getState(page), DEFAULTS);

    await page.openTab('Play along');
    await page.changeSetting('[data-instrument="cello"]');
    await page.changeSetting('[data-intonation="just"]');
    await page.changeSetting('[data-pitch="high"]');
    await page.choose('#referencePitchSelect', 442);
    await page.choose('#keySelect', 2);
    await page.choose('#tempoInput', 77);
    await page.choose('#beatsSelect', 6);
    await page.choose('#subdivisionSelect', 3);
    await page.choose('#droneSlider', 35);
    await page.reload();
    await page.checkEqual('after a reload', await getState(page), {
        mode: 'notes', instrument: 'cello', referencePitch: 442, intonation: 'just', key: 2,
        tempo: 77, beatsPerBar: 6, subdivision: 3, metronomePitch: 'high', droneVolume: 35
    });
    await page.checkEqual('the controls show it too', await page.run(() => [
        ...['referencePitchSelect', 'keySelect', 'tempoInput', 'beatsSelect', 'subdivisionSelect', 'droneSlider'].map(id => document.getElementById(id).value),
        ...[...document.querySelectorAll('.selected')].map(button => button.textContent.trim())
    ]), ['442', '2', '77', '6', '3', '35', 'Play along', 'Auto', 'Cello', 'Just', 'High']);
});

test('sharing the browser\'s storage with the other apps', async t => {
    const page = await openBrowser(t);
    await page.goTo('/blank');
    const otherApps = { mode: 'something', key: 'else', instrument: 'piano', songLists: '[]' };
    await page.run(data => Object.entries(data).forEach(([name, value]) => localStorage.setItem(name, value)), otherApps);
    await page.reload();
    await page.checkEqual('their data isn\'t used', await getState(page), DEFAULTS);
    const saved = await page.run(() => Object.fromEntries(Array.from(localStorage, (_, i) => localStorage.key(i))
        .map(name => [name, localStorage.getItem(name)])));
    await page.checkEqual('it isn\'t changed', Object.fromEntries(Object.keys(otherApps).map(name => [name, saved[name]])), otherApps);
    await page.checkEqual('all our names start with violinTuner', Object.keys(saved)
        .filter(name => !(name in otherApps) && !name.startsWith('violinTuner.')), []);
});

test('saved data that makes no sense', async t => {
    const page = await openBrowser(t);
    await page.openWith(Object.fromEntries(Object.keys(DEFAULTS).map(name => [name, 'nonsense'])));
    await page.checkEqual('the defaults are used', await getState(page), DEFAULTS);
    await page.openWith({ referencePitch: 4400, key: 50, tempo: 9999, beatsPerBar: 0, subdivision: 9, droneVolume: 500 });
    await page.checkEqual('numbers that are too large or small', await getState(page), { ...DEFAULTS, tempo: 240 });
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
