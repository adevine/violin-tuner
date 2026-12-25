// Shared code for the tests: opens the page in a hidden copy of Chrome, and clicks, types and looks around in it like a
// user would. It controls Chrome through its built-in DevTools protocol, so no test libraries are needed. The page gets
// a fake microphone, which hears whatever the test plays.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export const REPO_FOLDER = path.join(import.meta.dirname, '..');

const CHROME_PATHS = [
    process.env.CHROME_PATH, // set this if Chrome isn't found
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
];

const CONTENT_TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.wav': 'audio/wav',
    '.webmanifest': 'application/manifest+json'
};

// How long Chrome may take to answer, in milliseconds. Very rarely it gets stuck when it starts, because of a problem in
// macOS, and the tests would otherwise wait forever.
const COMMAND_TIMEOUT = 20000;

export const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

// Serves the files in this repo, as GitHub Pages would. Also has an empty page at /blank, used to set up saved data
// before the real page opens.
export async function startWebServer() {
    const server = http.createServer((request, response) => {
        const urlPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
        if (urlPath === '/blank') {
            response.setHeader('Content-Type', 'text/html');
            response.end('<!DOCTYPE html>');
            return;
        }
        const filePath = path.join(REPO_FOLDER, urlPath === '/' ? 'index.html' : urlPath);
        if (!filePath.startsWith(REPO_FOLDER) || !fs.existsSync(filePath)) {
            response.statusCode = 404;
            response.end();
            return;
        }
        response.setHeader('Content-Type', CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream');
        response.end(fs.readFileSync(filePath));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const url = `http://localhost:${server.address().port}`;
    return { url, stop: () => { server.closeAllConnections(); server.close(); } };
}

// Starts Chrome with a new, empty profile that is deleted afterwards, so your own Chrome isn't affected
async function startChrome() {
    const chromePath = CHROME_PATHS.find(chromePath => chromePath && fs.existsSync(chromePath));
    assert.ok(chromePath, 'Chrome was not found. Set the CHROME_PATH environment variable to where it is.');

    const profileFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'violin-tuner-test-'));
    const chrome = spawn(chromePath, [
        '--headless=new',
        '--remote-debugging-port=0', // picks any free port
        '--no-first-run',
        // Use a pretend speaker. With --mute-audio instead, running the tests many times can leave the Mac's audio service
        // (coreaudiod) with hundreds of open sessions, which keep it very busy until it's restarted.
        '--disable-audio-output',
        '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', // no access to the internet
        `--user-data-dir=${profileFolder}`,
        'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    // Chrome prints the address for controlling it when it's ready
    const host = await new Promise((resolve, reject) => {
        let output = '';
        chrome.stderr.on('data', data => {
            output += data;
            const match = output.match(/ws:\/\/([^/]+)\//);
            if (match) {
                resolve(match[1]);
            }
        });
        setTimeout(() => reject(new Error(`Chrome did not start: ${output}`)), 20000).unref();
    });

    const stop = async () => {
        const hasExited = new Promise(resolve => chrome.once('exit', resolve));
        chrome.kill();
        const forceExit = setTimeout(() => chrome.kill('SIGKILL'), 5000); // in case Chrome is stuck
        await hasExited;
        clearTimeout(forceExit);
        fs.rmSync(profileFolder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    };
    return { host, stop };
}

// Opens a browser for a test, and closes it when the test ends. Returns an object with everything a test needs to use
// the page and to check what it did.
export async function openBrowser(test) {
    const webServer = await startWebServer();
    test.after(webServer.stop);
    const chrome = await startChrome();
    test.after(chrome.stop);

    const tabs = await (await fetch(`http://${chrome.host}/json`, { signal: AbortSignal.timeout(COMMAND_TIMEOUT) })).json();
    const socket = new WebSocket(tabs.find(({ type }) => type === 'page').webSocketDebuggerUrl);
    await new Promise(resolve => socket.onopen = resolve);
    test.after(() => socket.close());

    let lastCommandId = 0;
    const waitingCommands = new Map();
    let onPageLoaded = null;

    // Sends a DevTools protocol command to Chrome, see https://chromedevtools.github.io/devtools-protocol/
    const send = (method, params = {}) => new Promise((resolve, reject) => {
        lastCommandId++;
        const timer = setTimeout(() => reject(new Error(`Chrome is stuck (no answer to ${method}). Run the test again.`)), COMMAND_TIMEOUT);
        waitingCommands.set(lastCommandId, {
            resolve: result => { clearTimeout(timer); resolve(result); },
            reject: error => { clearTimeout(timer); reject(error); }
        });
        socket.send(JSON.stringify({ id: lastCommandId, method, params }));
    });

    const page = {
        errors: [], // every JavaScript error in the page so far

        // Runs a function inside the page and returns its result. It can use everything in index.html's script, but
        // nothing from the test, except for any arguments passed after it.
        async run(pageFunction, ...args) {
            const expression = `(${pageFunction})(...${JSON.stringify(args)})`;
            const { result, exceptionDetails } =
                await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
            if (exceptionDetails) {
                throw new Error(`Error in page: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
            }
            return result.value;
        },

        // Waits until a function inside the page returns something true
        async waitFor(pageFunction, ...args) {
            for (let i = 0; i < 100; i++) {
                if (await page.run(pageFunction, ...args)) {
                    return;
                }
                await sleep(50);
            }
            throw new Error(`Waited 5 seconds in vain for: ${pageFunction} ${JSON.stringify(args)}`);
        },

        async goTo(urlPath) {
            const isLoaded = new Promise(resolve => onPageLoaded = resolve);
            await send('Page.navigate', { url: webServer.url + urlPath });
            await isLoaded;
        },

        reload: () => page.goTo('/'),

        // Opens the page as a browser that only has the given data in its local storage. The names are without the
        // "violinTuner." at the start, e.g. { mode: 'notes', key: 0 }.
        async openWith(savedData = {}) {
            await page.goTo('/blank');
            await page.run(savedData => {
                localStorage.clear();
                Object.entries(savedData).forEach(([key, value]) => localStorage.setItem('violinTuner.' + key, value));
            }, savedData);
            await page.goTo('/');
        },

        // Stops the web server, so that the page can't reach its files any more, as if offline
        goOffline: () => webServer.stop(),

        // What Chrome thinks is missing before the page can be installed as an app
        installProblems: async () => (await send('Page.getInstallabilityErrors')).installabilityErrors,

        // Clicks the middle of an element. With holdFor, the mouse button is held down for that many milliseconds.
        async click(selector, { holdFor = 0 } = {}) {
            const position = await page.run(selector => {
                const element = document.querySelector(selector);
                if (!element?.checkVisibility()) {
                    throw new Error(`Nothing to click for ${selector}`);
                }
                element.scrollIntoView({ block: 'center' });
                const { x, y, width, height } = element.getBoundingClientRect();
                return { x: x + width / 2, y: y + height / 2 };
            }, selector);
            await page.pressMouse(position);
            await sleep(holdFor);
            await page.releaseMouse(position);
            await sleep(50);
        },
        pressMouse: ({ x, y }) =>
            send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }),
        releaseMouse: ({ x, y }) =>
            send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }),

        // Picks an option in a dropdown, moves a slider, or fills in a text box
        async choose(selector, value) {
            await page.run((selector, value) => {
                const element = document.querySelector(selector);
                element.value = value;
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
            }, selector, value);
        },

        openTab: name => page.click(`.tab-btn[data-mode="${{ 'Tune': 'strings', 'Play along': 'notes' }[name]}"]`),

        // Changes something in the settings dialog, given the button to click in it
        async changeSetting(selector) {
            await page.click('#settingsBtn');
            await page.click(selector);
            await page.click('#closeSettingsBtn');
        },

        text: selector => page.run(selector => document.querySelector(selector).textContent.trim(), selector),
        isShown: selector => page.run(selector => document.querySelector(selector).checkVisibility(), selector),

        // Changes the size of the window, e.g. to that of a phone
        setSize: (width, height) =>
            send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 }),

        // Saves a picture of the page, for looking at it yourself while working on a test
        async saveScreenshot(filePath) {
            const { data } = await send('Page.captureScreenshot', { format: 'png' });
            fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
        },

        // ── Sound: see setUpFakeSound() ──

        // What the microphone hears, over and over until something else is played: a file in the recordings folder, a
        // plain tone of a number of Hz, or nothing
        playRecording: name => page.run(name => fakeSound.playRecording(name), name),
        playTone: frequency => page.run(frequency => fakeSound.playTone(frequency), frequency),
        playNothing: () => page.run(() => fakeSound.stop()),

        // How loudly the microphone also hears the metronome and the drone, from 0 (at first) to 1. 0.3 is like loud
        // speakers, and 1 like a phone's speaker right next to its microphone.
        setSpeakersHeard: volume => page.run(volume => fakeSound.setSpeakersHeard(volume), volume),

        // Waits until the dial shows a note, e.g. "D4"
        waitForNote: name => page.waitFor(name => document.getElementById('noteName').textContent === name, name),

        // How many cents the dial shows, once it has settled on what the microphone hears now
        async cents() {
            await sleep(400);
            return parseInt(await page.text('#details'));
        },

        // Every different note the dial shows during the next 1.2 seconds
        notesShown: () => page.run(async () => {
            const names = new Set();
            for (let i = 0; i < 30; i++) {
                names.add(document.getElementById('noteName').textContent);
                await new Promise(resolve => setTimeout(resolve, 40));
            }
            return [...names];
        }),

        // Checks are reported one by one, and the test carries on after a failed one
        check: (name, isOk, details = '') =>
            test.test(name, () => assert.ok(isOk, `This is not true. ${details && JSON.stringify(details, null, 4)}`)),
        checkEqual: (name, actual, expected) =>
            test.test(name, () => assert.deepEqual(actual, expected))
    };

    socket.onmessage = event => {
        const { id, method, params, result, error } = JSON.parse(event.data);
        if (id) {
            const { resolve, reject } = waitingCommands.get(id);
            error ? reject(new Error(error.message)) : resolve(result);
        } else if (method === 'Page.loadEventFired') {
            onPageLoaded?.();
        } else if (method === 'Runtime.exceptionThrown') {
            page.errors.push(params.exceptionDetails.exception?.description);
        }
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await page.setSize(900, 900);
    // this runs before the page's own script
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${setUpFakeSound})()` });
    return page;
}

// Replaces the microphone with a fake one, and keeps track of the sounds the page makes.
// Note this runs inside the page, not in Node.
function setUpFakeSound() {
    const connect = AudioNode.prototype.connect;
    const start = AudioScheduledSourceNode.prototype.start;
    const speakers = new Map(); // for every audio context of the page that makes sound: what it sends to the speakers
    let context = null;         // the audio context for the fake microphone
    let microphone = null;
    let speakersVolume = null;  // the microphone hears the speakers through this
    let speakersHeard = 0;      // how loudly, from 0 to 1
    let sound = null;

    const startMicrophone = () => {
        if (!context) {
            context = new AudioContext();
            microphone = context.createMediaStreamDestination();
            speakersVolume = context.createGain();
            speakersVolume.gain.value = speakersHeard;
            connect.call(speakersVolume, microphone);
        }
        context.resume();
    };
    const play = (source, volume) => {
        window.fakeSound.stop();
        const gain = context.createGain();
        gain.gain.value = volume;
        connect.call(source, gain);
        connect.call(gain, microphone);
        start.call(source);
        sound = source;
    };

    window.fakeSound = {
        microphoneRequests: [],     // what the page asked for, each time it asked for the microphone
        isMicrophoneBlocked: false,
        clicks: [],                 // every sound planned for an exact time: { time, frequency, plannedAt }

        async playRecording(name) {
            startMicrophone();
            const response = await fetch(`/tests/recordings/${name}.wav`);
            const source = context.createBufferSource();
            source.buffer = await context.decodeAudioData(await response.arrayBuffer());
            source.loop = true;
            play(source, 1);
        },
        playTone(frequency) {
            startMicrophone();
            const source = context.createOscillator();
            source.frequency.value = frequency;
            play(source, 0.2);
        },
        stop() {
            sound?.stop();
            sound = null;
        },
        setSpeakersHeard(volume) {
            speakersHeard = volume;
            if (speakersVolume) {
                speakersVolume.gain.value = volume;
            }
        },
        // how loud the sound going to the speakers is (root mean square), over the last 0.7 seconds
        speakersLevel() {
            let level = 0;
            for (const [speakersContext, { meter }] of speakers) {
                if (speakersContext.state === 'running') {
                    const samples = new Float32Array(meter.fftSize);
                    meter.getFloatTimeDomainData(samples);
                    level += Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
                }
            }
            return level;
        }
    };

    navigator.mediaDevices.getUserMedia = async constraints => {
        window.fakeSound.microphoneRequests.push(constraints);
        if (window.fakeSound.isMicrophoneBlocked) {
            throw new DOMException('Permission denied', 'NotAllowedError');
        }
        startMicrophone();
        return microphone.stream.clone();
    };

    // everything sent to the speakers also goes to a meter and to the fake microphone
    AudioNode.prototype.connect = function (target, ...rest) {
        if (target instanceof AudioDestinationNode && this.context !== context) {
            if (!speakers.has(this.context)) {
                startMicrophone();
                const meter = this.context.createAnalyser();
                meter.fftSize = 32768;
                const output = this.context.createMediaStreamDestination();
                connect.call(context.createMediaStreamSource(output.stream), speakersVolume);
                speakers.set(this.context, { meter, output });
            }
            connect.call(this, speakers.get(this.context).meter);
            connect.call(this, speakers.get(this.context).output);
        }
        return connect.call(this, target, ...rest);
    };

    AudioScheduledSourceNode.prototype.start = function (time, ...rest) {
        if (time !== undefined) {
            window.fakeSound.clicks.push({ time, frequency: this.frequency.value, plannedAt: this.context.currentTime });
        }
        return start.call(this, time, ...rest);
    };
}
