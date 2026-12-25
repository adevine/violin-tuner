// Pitch detection for the tuner: finds the pitch of a short piece of sound, such as one note played on a string
// instrument.
//
// This file stands on its own, with no other dependencies. It is loaded by index.html with a plain <script> tag before
// the page's own script, and provides one function:
//
//     detectPitch(samples, sampleRate, minFrequency, maxFrequency)
//
// samples is an array of audio samples from -1 to 1 (e.g. a Float32Array from an AnalyserNode's
// getFloatTimeDomainData()), and sampleRate is the number of samples per second. It returns the pitch in Hz, between
// minFrequency and maxFrequency, or null if there is no clear note (e.g. silence or noise).
//
// samples should hold at least 2 or 3 repeats of the lowest note to be detected: e.g. 4096 samples (about 90
// milliseconds) is enough for a cello's lowest note, C2 at 65 Hz.

// ── Settings ─────────────────────────────────────────────────────────────

// sounds quieter than this (root mean square of the samples, from 0 to 1) are treated as silence. This is low, as phones
// record quietly without automatic volume, and noise is already ignored by MIN_CLARITY.
const MIN_VOLUME = 0.001;

// how clearly a sound must repeat (from 0 to 1) to count as a note rather than noise
const MIN_CLARITY = 0.85;

// how nearly a shorter repeat (a higher note) must line up as well as the best one to be chosen, from 0 to 1.
// This is kept fairly loose because of sympathetic strings: e.g. the open A makes the open D string ring
// (the A's 2nd harmonic is the D's 3rd), and together they only fully repeat every 3 periods of the A. If
// the D rings loudly enough, a strict threshold reads the A as the D an octave below the D string (146.7 Hz).
const PEAK_THRESHOLD = 0.9;

// how nearly a period must line up as well as twice the period, to not be read as the octave below. This is
// strict because the violin's open G often has a weak fundamental and odd harmonics next to a strong 2nd
// harmonic, especially with a practice mute or a small microphone, so the sound almost repeats every half
// period (lining up about 0.92 as well as at the full period). Tested with a recording of a muted open G:
// 0.95 or lower sometimes reads it an octave high.
const OCTAVE_THRESHOLD = 0.97;

// ── Pitch detection ──────────────────────────────────────────────────────

// Finds the pitch (in Hz) of the sound in samples, between minFrequency and maxFrequency, or returns null if
// there is no clear note.
//
// This uses the McLeod Pitch Method (Philip McLeod and Geoff Wyvill, "A Smarter Way to Find Pitch", 2005).
// It compares the sound with copies of itself shifted later in time by different amounts (the "lag"). A
// note repeats itself every period, so the copy shifted by exactly one period lines up best with the
// original, and the frequency is 1 / period. The comparison is normalized to between -1 and 1, so we can
// tell how clearly the sound repeats, and ignore noise.
function detectPitch(samples, sampleRate, minFrequency, maxFrequency) {
    const size = samples.length;

    // treat quiet sounds as silence
    let sumOfSquares = 0;
    for (let i = 0; i < size; i++) {
        sumOfSquares += samples[i] * samples[i];
    }
    if (Math.sqrt(sumOfSquares / size) < MIN_VOLUME) {
        return null;
    }

    // the range of lags (in samples) that covers minFrequency to maxFrequency
    const minLag = Math.floor(sampleRate / maxFrequency);
    const maxLag = Math.ceil(sampleRate / minFrequency);

    // similarity[lag] is how well the sound lines up with itself shifted by lag samples, from -1 to 1
    // (the "normalized square difference function" in the paper)
    const similarity = new Float32Array(maxLag + 2);
    // energy is the sum of the squares of both overlapping parts. It starts as twice the sum of squares of
    // all the samples, and each lag step removes one sample from each end of the overlap.
    let energy = 2 * sumOfSquares;
    for (let lag = 0; lag <= maxLag + 1; lag++) {
        let product = 0;
        for (let i = 0; i < size - lag; i++) {
            product += samples[i] * samples[i + lag];
        }
        similarity[lag] = energy > 0 ? 2 * product / energy : 0;
        energy -= samples[size - 1 - lag] * samples[size - 1 - lag] + samples[lag] * samples[lag];
    }

    // the sound always lines up perfectly with itself at lag 0, so skip past that first hump
    let lag = 1;
    while (lag <= maxLag && similarity[lag] > 0) {
        lag++;
    }

    // find the highest point of each later hump above zero: these are the candidate periods
    const peaks = [];
    let bestInHump = -1;
    for (; lag <= maxLag; lag++) {
        if (similarity[lag] > 0) {
            if (bestInHump < 0 || similarity[lag] > similarity[bestInHump]) {
                bestInHump = lag;
            }
        } else if (bestInHump >= 0) {
            peaks.push(bestInHump);
            bestInHump = -1;
        }
    }
    if (peaks.length === 0) {
        return null;
    }

    // the true top of each peak usually falls between two samples: fit a parabola through the peak and its
    // neighbors to estimate where the real top is, and how high it is
    const tops = peaks.map(peak => {
        const before = similarity[peak - 1];
        const at = similarity[peak];
        const after = similarity[peak + 1];
        const curve = before - 2 * at + after;
        const shift = curve === 0 ? 0 : (before - after) / (2 * curve);
        return { lag: peak + shift, height: at - (before - after) * shift / 4 };
    });

    // multiples of the period (lower notes) line up nearly as well as the period itself, so rather than
    // taking the highest peak, take the first peak that is nearly as high as the highest one
    const highest = Math.max(...tops.map(top => top.height));
    let period = tops.find(top => top.height >= PEAK_THRESHOLD * highest);

    // then check the octave below: if the sound lines up clearly better at twice the period, the note is
    // really an octave lower (see OCTAVE_THRESHOLD)
    while (true) {
        const double = tops.find(top => Math.abs(top.lag - 2 * period.lag) <= 0.03 * period.lag);
        if (!double || period.height >= OCTAVE_THRESHOLD * double.height) {
            break;
        }
        period = double;
    }

    // a sound above maxFrequency also lines up with itself after 2, 3 or more periods, so it could be mistaken for a
    // lower note: e.g. the metronome's 4500 Hz clicks for 1500 Hz. That's why the periods that are too short are only
    // ruled out here, and not when looking for the peaks.
    if (period.lag < minLag || period.height < MIN_CLARITY) {
        return null;
    }
    return sampleRate / period.lag;
}
