// Telling iPhones and iPads what kind of sound the page plays, as silent mode mutes it otherwise. Chrome doesn't have this
// setting, so these tests use a fake one. See safari.test.mjs for the real one.

import { test } from 'node:test';
import { openBrowser } from './helpers.mjs';

test('the kind of sound the page plays', async t => {
    const page = await openBrowser(t);
    await page.openWith({ mode: 'notes' });
    await page.run(() => {
        // a fake setting, and a microphone that is refused in the wrong mode, like in Safari
        const audioSession = { type: 'auto' };
        Object.defineProperty(navigator, 'audioSession', { configurable: true, value: audioSession });
        const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async constraints => {
            if (audioSession.type === 'playback') {
                throw new DOMException('AudioSession category is not compatible with audio capture.', 'InvalidStateError');
            }
            return getUserMedia(constraints);
        };
    });
    const type = () => page.run(() => navigator.audioSession.type);

    await page.checkEqual('nothing is set before any sound is played', await type(), 'auto');
    await page.click('#metronomeBtn');
    await page.checkEqual('the metronome isn\'t muted', await type(), 'playback');
    await page.click('#metronomeBtn');
    await page.run(() => { navigator.audioSession.type = 'auto'; });
    await page.click('#droneBtn');
    await page.checkEqual('the drone isn\'t muted', await type(), 'playback');

    await page.click('#startBtn');
    await page.playTone(440);
    await page.waitForNote('A4');
    await page.checkEqual('listening works while the drone plays', [await type(), await page.text('#message')], ['play-and-record', '']);
    await page.click('#metronomeBtn');
    await page.checkEqual('starting the metronome doesn\'t stop the microphone', await type(), 'play-and-record');
    await page.click('#startBtn');
    await page.checkEqual('the sound still isn\'t muted after listening', await type(), 'playback');

    await page.run(() => { fakeSound.isMicrophoneBlocked = true; });
    await page.click('#startBtn');
    await page.waitFor(() => document.getElementById('message').textContent !== '');
    await page.checkEqual('nor after the microphone was blocked', await type(), 'playback');
    await page.checkEqual('there are no errors in the page', page.errors, []);
});
