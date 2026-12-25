// The pitch detection (pitch-detection.js), without a browser

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { REPO_FOLDER } from './helpers.mjs';

const WINDOW_SIZE = 4096;    // the same as in index.html
const MAX_FREQUENCY = 2100;

// pitch-detection.js is a plain script rather than a module, so run it like a <script> tag would
const script = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(REPO_FOLDER, 'pitch-detection.js'), 'utf8'), script);
const { detectPitch } = script;

const centsBetween = (a, b) => 1200 * Math.log2(a / b);

// A tone like that of a string: volumes has the volume of each harmonic
function makeTone(frequency, volumes, sampleRate) {
    return new Float32Array(WINDOW_SIZE).map((_, i) => volumes.reduce((sum, volume, harmonic) => {
        const harmonicFrequency = frequency * (harmonic + 1);
        return harmonicFrequency > sampleRate / 2 ? sum
            : sum + 0.2 * volume * Math.sin(2 * Math.PI * harmonicFrequency * i / sampleRate + harmonic);
    }, 0));
}

// Makes a sound louder or quieter, so that its volume (root mean square) is volume
function setVolume(samples, volume) {
    const currentVolume = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
    return samples.map(sample => sample * volume / currentVolume);
}

// The samples of a recording: a WAV file with one channel of 16 bit samples
function readRecording(name) {
    const file = fs.readFileSync(path.join(import.meta.dirname, 'recordings', `${name}.wav`));
    const start = file.indexOf('data') + 8;
    return new Float32Array((file.length - start) / 2).map((_, i) => file.readInt16LE(start + 2 * i) / 32768);
}

test('every note from C2 to C7', async t => {
    for (const sampleRate of [44100, 48000]) {
        const problems = [];
        for (let semitones = -33; semitones <= 27; semitones++) { // from A4
            const frequency = 440 * 2 ** (semitones / 12);
            const pitch = detectPitch(makeTone(frequency, [1, 0.6, 0.4, 0.3, 0.2, 0.1], sampleRate), sampleRate, 45, MAX_FREQUENCY);
            const allowedCents = semitones <= 19 ? 1.5 : 5; // less exact above E6: see "High notes" in CLAUDE-DECISIONS.md
            if (pitch === null || Math.abs(centsBetween(pitch, frequency)) > allowedCents) {
                problems.push({ semitones, frequency, pitch });
            }
        }
        await t.test(`at ${sampleRate} samples per second`, () => assert.deepEqual(problems, []));
    }
});

test('sounds without a clear note', async t => {
    const detect = samples => detectPitch(samples, 44100, 100, MAX_FREQUENCY);
    let seed = 1;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1; // the same noise every time
    await t.test('silence', () => assert.equal(detect(new Float32Array(WINDOW_SIZE)), null));
    await t.test('noise', () => assert.equal(detect(new Float32Array(WINDOW_SIZE).map(() => random() * 0.2)), null));
    await t.test('a note that is too quiet', () =>
        assert.equal(detect(setVolume(makeTone(440, [1], 44100), 0.0005)), null));
    await t.test('tones that are too high, which aren\'t read as lower notes', () => {
        for (const frequency of [2300, 3000, 4500, 6000]) { // 4500 Hz is the metronome's high pitch
            assert.equal(detect(makeTone(frequency, [1], 44100)), null, `${frequency} Hz`);
        }
    });
});

test('recordings of a violin', async t => {
    // [recording, frequency, what it is]. The first two need their threshold in pitch-detection.js.
    const recordings = [
        ['g', 440 * 4 / 9, 'the muted open G isn\'t read an octave high (OCTAVE_THRESHOLD)'],
        ['a-right-after-d', 440, 'the A isn\'t misread while the D still rings (PEAK_THRESHOLD)'],
        ['d', 440 * 2 / 3, 'open D'],
        ['a', 440, 'open A'],
        ['e', 440 * 3 / 2, 'open E'],
        ['third-finger-g', 440 * 8 / 9, 'G an octave above the open string'],
        ['third-finger-d', 440 * 4 / 3, 'D an octave above the open string']
    ];
    for (const [name, frequency, description] of recordings) {
        const samples = readRecording(name);
        const wrong = [];
        const wrongWhenQuiet = [];
        const check = (samples, start, list) => {
            const pitch = detectPitch(samples, 44100, 100, MAX_FREQUENCY);
            if (pitch === null || Math.abs(centsBetween(pitch, frequency)) > 25) {
                list.push(`${pitch?.toFixed(1)} Hz at ${(start / 44100).toFixed(2)} s`);
            }
        };
        for (let start = 0; start + WINDOW_SIZE <= samples.length; start += 2205) { // every 50 milliseconds
            const window = samples.subarray(start, start + WINDOW_SIZE);
            check(window, start, wrong);
            check(setVolume(window, 0.0012), start, wrongWhenQuiet); // as phones can record this quietly (MIN_VOLUME)
        }
        await t.test(description, () => assert.deepEqual(wrong, []));
        await t.test(`${description}, recorded very quietly`, () => assert.deepEqual(wrongWhenQuiet, []));
    }
});
