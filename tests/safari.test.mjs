// Checks the sound in Safari's engine (WebKit), as that's the part most likely to differ from Chrome. This only works on
// a Mac with Apple's command line tools (xcode-select --install), and is skipped otherwise. It can't use a microphone.

import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { startWebServer } from './helpers.mjs';

const run = promisify(execFile); // unlike spawnSync, this lets the web server below keep working in the meantime

const canRun = process.platform === 'darwin' && spawnSync('xcrun', ['--find', 'swiftc']).status === 0;

test('Safari\'s engine', { skip: canRun ? false : 'needs a Mac with Apple\'s command line tools' }, async t => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'violin-tuner-test-'));
    t.after(() => fs.rmSync(folder, { recursive: true }));
    const webServer = await startWebServer();
    t.after(webServer.stop);

    const program = path.join(folder, 'safari-page');
    await run('xcrun', ['swiftc', '-o', program, path.join(import.meta.dirname, 'safari-page.swift')]);
    const scriptFile = path.join(folder, 'script.js');
    fs.writeFileSync(scriptFile, `return JSON.stringify(await (${testInPage})())`);
    const { stdout } = await run(program, [webServer.url, scriptFile]);
    const results = JSON.parse(stdout);

    await t.test('the drone plays the right note', () =>
        assert.ok(Math.abs(1200 * Math.log2(results.dronePitch / (440 * 2 / 3))) < 1, `${results.dronePitch} Hz`));
    await t.test('the metronome plays', () => assert.ok(results.metronomeLevel > 0.01, `${results.metronomeLevel}`));
    await t.test('the high clicks are filtered out for the dial, but notes aren\'t', () =>
        assert.ok(results.filteredClick < 0.05 && results.filteredNote > 0.5, JSON.stringify(results)));
    await t.test('silent mode is told not to mute the drone and metronome', () =>
        assert.deepEqual(results.audioSessionTypes, ['auto', 'playback', 'playback']));
    await t.test('the microphone is only asked for in a mode that allows it', () =>
        assert.deepEqual(results.microphoneTypes, ['play-and-record', 'playback']));
    await t.test('both can be stopped', () => assert.deepEqual(results.contextsAfterStopping, [null, null]));
    await t.test('the settings open', () => assert.equal(results.isDialogOpen, true));
    await t.test('there are no errors in the page', () => assert.deepEqual(results.errors, []));
});

// Note this runs inside the page, not in Node
async function testInPage() {
    const errors = [];
    addEventListener('error', ({ message }) => errors.push(message));
    addEventListener('unhandledrejection', ({ reason }) => errors.push(String(reason)));
    const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

    // send the sound to a meter instead of the speakers, so the test makes no noise
    const connect = AudioNode.prototype.connect;
    let meter = null;
    AudioNode.prototype.connect = function (target, ...rest) {
        if (!(target instanceof AudioDestinationNode)) {
            return connect.call(this, target, ...rest);
        }
        if (meter?.context !== this.context) {
            meter = this.context.createAnalyser();
            meter.fftSize = 32768; // the largest possible, which holds about 0.7 seconds
            const silence = this.context.createGain();
            silence.gain.value = 0;
            connect.call(meter, silence);
            connect.call(silence, target);
        }
        return connect.call(this, meter);
    };
    const readMeter = () => {
        const samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return samples;
    };

    selectMode('notes');
    selectIntonation('just');
    selectKey(-1);
    const audioSessionTypes = [navigator.audioSession.type];
    startDrone();
    audioSessionTypes.push(navigator.audioSession.type);
    await sleep(1200);
    const dronePitch = detectPitch(readMeter().slice(-4096), droneContext.sampleRate, 100, MAX_FREQUENCY);
    stopDrone();

    setTempo(240);
    startMetronome();
    audioSessionTypes.push(navigator.audioSession.type);
    await sleep(600); // once, as WebKit slows down timers in a window that isn't on the screen
    const metronomeLevel = Math.max(...readMeter());
    stopMetronome();
    const contextsAfterStopping = [droneContext, metronomeContext];

    // Stand in for the microphone, which this window can't use, and refuse it
    const microphoneTypes = [];
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
        getUserMedia: async () => {
            microphoneTypes.push(navigator.audioSession.type);
            throw new DOMException('Refused', 'NotAllowedError');
        }
    } });
    await startTuner();
    microphoneTypes.push(navigator.audioSession.type); // and after it was refused

    // Send tones through the filter that connectMicrophone() builds, by standing in for the microphone
    const filteredLevel = async frequency => {
        audioContext = new OfflineAudioContext(1, 44100, 44100);
        microphoneSource = audioContext.createOscillator();
        microphoneSource.frequency.value = frequency;
        analyser = audioContext.createGain();
        connect.call(analyser, audioContext.destination);
        metronomeContext = {}; // as if the metronome is playing
        metronomePitch = 'high';
        connectMicrophone();
        microphoneSource.start();
        const samples = (await audioContext.startRendering()).getChannelData(0).slice(22050);
        audioContext = microphoneSource = analyser = metronomeContext = null;
        clickFilters = [];
        return Math.max(...samples);
    };
    const filteredClick = await filteredLevel(4500);
    const filteredNote = await filteredLevel(1500);

    openSettings();
    const isDialogOpen = document.getElementById('settingsDialog').open;
    return {
        errors, dronePitch, metronomeLevel, audioSessionTypes, microphoneTypes, filteredClick, filteredNote,
        contextsAfterStopping, isDialogOpen
    };
}
