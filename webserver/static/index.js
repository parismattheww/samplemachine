// ============================================================
//  SAMPLE MACHINE
//   1. Audio and the Pad class
//   2. The pads on the page
//   3. Waveform and zoom
//   4. BPM and key finder
//   5. Loading an mp3
//   6. Input: keyboard and ESP32
// ============================================================


// ---------- 1. Audio ----------

// "interactive" asks the browser for the lowest possible delay
const audioContext = new AudioContext({ latencyHint: 'interactive' });

let sampleBuffer = null;    // the decoded mp3
let currentSource = null;   // the ONE sound that is playing right now
let currentGain = null;     // volume control of that sound (used for fading)
let currentPad = null;      // the pad that started that sound
let selectedPad = null;     // the pad that gets its start point from the waveform
let masterPitch = 0;        // pitch of the whole file in semitones
let tempoRatio = 1;         // 1 = original speed, 1.1 = 10% faster
let detectedBpm = null;     // the BPM of the sample
let detectedKey = null;     // the key of the sample

// needed to draw the playhead
let playFrom = 0;           // position in the sample (seconds) at the moment "playStartedAt"
let playStartedAt = 0;      // audioContext time of that moment
let playRate = 1;           // playback speed (changes with pitch and tempo)

// the waveform is only redrawn when something changed (or while a sound plays)
let needsRedraw = true;

const FADE_IN = 0.002;      // 2 ms fade in and 8 ms fade out:
const FADE_OUT = 0.008;     // this stops the "click" when a sound starts or stops

function redraw() {
  needsRedraw = true;
}

function isPlaying() {
  return currentSource !== null && audioContext.state === 'running';
}

// Fade out the sound that is playing right now and forget it
function stopCurrentSource() {
  if (!currentSource) return;

  const now = audioContext.currentTime;
  currentGain.gain.cancelScheduledValues(now);
  currentGain.gain.setValueAtTime(currentGain.gain.value, now);
  currentGain.gain.linearRampToValueAtTime(0, now + FADE_OUT);
  currentSource.stop(now + FADE_OUT + 0.005);

  currentSource = null;
  currentGain = null;
  currentPad = null;
}

// Pitch or tempo changed: change the sound that is playing right now, without restarting it
function updateLiveSource() {
  if (!currentSource || !currentPad) return;

  const now = audioContext.currentTime;
  playFrom += (now - playStartedAt) * playRate;         // where are we now?
  playStartedAt = now;                                  // start counting again from here

  const semitones = masterPitch + currentPad.pitch;
  playRate = tempoRatio * Math.pow(2, semitones / 12);
  currentSource.playbackRate.value = tempoRatio;
  currentSource.detune.value = semitones * 100;         // 100 cents = 1 semitone
}


// ---------- The Pad class ----------
class Pad {
  constructor(name, label, key, color) {
    this.name = name;       // the name the ESP32 sends, for example "kick"
    this.label = label;     // text on the page
    this.key = key;         // keyboard key
    this.color = color;     // color of the marker in the waveform
    this.startTime = 0;     // where in the sample this pad starts (seconds)
    this.pitch = 0;         // pitch of this pad in semitones, -12 to +12
  }

  setStartTime(seconds) {
    this.startTime = seconds;
    redraw();
  }

  setPitch(semitones) {
    this.pitch = semitones;
  }

  play() {
    if (!sampleBuffer) return;                          // no mp3 loaded yet
    if (audioContext.state === 'suspended') audioContext.resume();

    stopCurrentSource();                                // only one sound at a time

    const now = audioContext.currentTime;
    const semitones = masterPitch + this.pitch;         // whole file + this pad
    const offset = Math.min(this.startTime, sampleBuffer.duration - 0.01);

    // the gain node gives a tiny fade in, so the start does not click
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE_IN);

    const source = audioContext.createBufferSource();
    source.buffer = sampleBuffer;
    source.playbackRate.value = tempoRatio;             // tempo slider
    source.detune.value = semitones * 100;              // 100 cents = 1 semitone
    source.connect(gain);
    gain.connect(audioContext.destination);
    source.start(now, offset);                          // start at the chosen point

    source.onended = () => {
      if (currentSource === source) {
        currentSource = null;
        currentGain = null;
        currentPad = null;
      }
      redraw();                                         // remove the playhead
    };

    currentSource = source;
    currentGain = gain;
    currentPad = this;
    playFrom = offset;
    playStartedAt = now;
    playRate = tempoRatio * Math.pow(2, semitones / 12);
    redraw();
  }
}


// ---------- 2. The pads on the page ----------

// The first 4 names must match the names in the .ino file.
// Pads 5 to 8 only work with the keyboard (C V N M) until you add more buttons.
const pads = [
  new Pad('kick',  'Pad 1', 'd', '#ff5d73'),
  new Pad('hihat', 'Pad 2', 'f', '#ffb84d'),
  new Pad('clap',  'Pad 3', 'j', '#4de0c0'),
  new Pad('snare', 'Pad 4', 'k', '#6ea8ff'),
  new Pad('pad5',  'Pad 5', 'c', '#c77dff'),
  new Pad('pad6',  'Pad 6', 'v', '#ff8fab'),
  new Pad('pad7',  'Pad 7', 'n', '#a8e063'),
  new Pad('pad8',  'Pad 8', 'm', '#f6e05e'),
];

// look up a pad by its name (ESP32) or its key (keyboard) in one step
const padsByName = {};
const padsByKey = {};
for (const pad of pads) {
  padsByName[pad.name] = pad;
  padsByKey[pad.key] = pad;
}

const padsDiv = document.getElementById('pads');

for (const pad of pads) {
  const box = document.createElement('div');
  box.className = 'pad';
  box.style.borderTop = '4px solid ' + pad.color;
  box.innerHTML = `
    <button class="play">${pad.key.toUpperCase()}</button>
    <div class="pad-name">${pad.label}</div>
    <div class="start-label">Start: 0.00 s</div>
    <label>Pitch: <span class="pitch-value">0</span> st
      <input type="range" class="pitch" min="-12" max="12" step="1" value="0">
    </label>
  `;
  padsDiv.appendChild(box);
  pad.box = box;   // remember the box so we can update it later

  // "pointerdown" reacts at the moment of the touch or click, so there is no extra delay
  box.onpointerdown = () => selectPad(pad);             // clicking anywhere on the pad selects it
  box.querySelector('.play').onpointerdown = () => pad.play();

  const pitchSlider = box.querySelector('.pitch');
  pitchSlider.oninput = () => setPadPitch(pad, Number(pitchSlider.value));
}

// Set the pitch of a pad AND update its slider and text
function setPadPitch(pad, semitones) {
  pad.setPitch(semitones);
  pad.box.querySelector('.pitch').value = semitones;
  pad.box.querySelector('.pitch-value').textContent = semitones;
  updateLiveSource();
}

function selectPad(pad) {
  selectedPad = pad;
  for (const p of pads) {
    p.box.classList.toggle('selected', p === pad);
  }
  redraw();
}
selectPad(pads[0]);   // start with the first pad selected

function updateStartLabels() {
  for (const pad of pads) {
    pad.box.querySelector('.start-label').textContent =
      'Start: ' + pad.startTime.toFixed(2) + ' s';
  }
}

// ---------- Pitch of the whole file ----------
const masterSlider = document.getElementById('master-pitch');
const masterValue = document.getElementById('master-pitch-value');

// Set the pitch of the whole file AND update the slider and text
function setMasterPitch(semitones) {
  masterPitch = semitones;
  masterSlider.value = semitones;
  masterValue.textContent = (semitones > 0 ? '+' : '') + semitones;
  updateLiveSource();
}

masterSlider.oninput = () => setMasterPitch(Number(masterSlider.value));

// ---------- Play / pause button ----------
const playPauseButton = document.getElementById('play-pause');

playPauseButton.onclick = () => {
  if (!sampleBuffer) return;

  if (isPlaying()) {
    audioContext.suspend();          // pause
  } else if (currentSource) {
    audioContext.resume();           // continue where we paused
  } else {
    selectedPad.play();              // nothing playing: start the selected pad
  }
  redraw();
};

// Show ▶ or ❚❚, depending on the state
function updatePlayPauseButton() {
  const symbol = isPlaying() ? '❚❚' : '▶';
  if (playPauseButton.textContent !== symbol) playPauseButton.textContent = symbol;
}


// ---------- 3. Waveform and zoom ----------

const canvas = document.getElementById('wave');
const ctx = canvas.getContext('2d');
const container = document.getElementById('wave-container');
const waveImage = document.createElement('canvas');     // the whole waveform is drawn here once

const RULER_HEIGHT = 24;          // space at the bottom for the time ruler
const PEAK_BINS = 16384;          // the file is summed up in this many pieces, once
const MAX_CANVAS_WIDTH = 16000;   // browsers cannot handle a canvas that is much wider

let basePeaks = null;             // lowest and highest value of each piece
let loudest = 0.01;               // loudest value in the file
let zoomLevel = 1;
let rebuildNeeded = false;        // the zoom changed: rebuild the waveform in the next frame
let rebuildCenter = 0.5;          // the part of the file that must stay in the middle

canvas.width = container.clientWidth;                   // fits the container at zoom 1x

// Go through the audio ONCE and remember the lowest and highest value per piece.
// Zooming only uses these pieces, so it never has to read the whole file again.
function computeBasePeaks(buffer) {
  const data = buffer.getChannelData(0);
  const mins = new Float32Array(PEAK_BINS);
  const maxs = new Float32Array(PEAK_BINS);
  const pieceSize = data.length / PEAK_BINS;
  loudest = 0.01;

  for (let b = 0; b < PEAK_BINS; b++) {
    const start = Math.floor(b * pieceSize);
    const end = Math.max(start + 1, Math.floor((b + 1) * pieceSize));

    let min = 0;
    let max = 0;
    for (let i = start; i < end && i < data.length; i++) {
      if (data[i] < min) min = data[i];
      if (data[i] > max) max = data[i];
    }

    mins[b] = min;
    maxs[b] = max;
    loudest = Math.max(loudest, -min, max);
  }

  basePeaks = { min: mins, max: maxs };
}

// Draw the whole waveform and the time ruler into waveImage.
// This only happens after loading a file or after zooming.
function drawWaveformImage() {
  const width = canvas.width;
  const height = canvas.height - RULER_HEIGHT;
  const middle = height / 2;

  waveImage.width = width;
  waveImage.height = canvas.height;
  const g = waveImage.getContext('2d');

  // background and center line
  g.fillStyle = '#16161d';
  g.fillRect(0, 0, width, canvas.height);
  g.fillStyle = '#2a2a3a';
  g.fillRect(0, middle, width, 1);

  // waveform with a gradient, scaled so quiet files are still easy to see
  const gradient = g.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#6ea8ff');
  gradient.addColorStop(0.5, '#b57bff');
  gradient.addColorStop(1, '#6ea8ff');
  g.fillStyle = gradient;

  for (let x = 0; x < width; x++) {
    // which pieces belong to this pixel column?
    const first = Math.floor(x * PEAK_BINS / width);
    const last = Math.max(first + 1, Math.floor((x + 1) * PEAK_BINS / width));

    let min = 0;
    let max = 0;
    for (let b = first; b < last && b < PEAK_BINS; b++) {
      if (basePeaks.min[b] < min) min = basePeaks.min[b];
      if (basePeaks.max[b] > max) max = basePeaks.max[b];
    }

    const top = middle - (max / loudest) * middle * 0.95;
    const bottom = middle - (min / loudest) * middle * 0.95;
    g.fillRect(x, top, 1, Math.max(1, bottom - top));
  }

  // time ruler: pick a step so the labels are not too close together
  const pxPerSecond = width / sampleBuffer.duration;
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60];
  const step = steps.find((s) => s * pxPerSecond >= 80) || 60;

  g.fillStyle = '#9aa0b5';
  g.font = '11px sans-serif';
  for (let t = 0; t <= sampleBuffer.duration; t += step) {
    const x = t * pxPerSecond;
    g.fillRect(x, height, 1, 6);
    g.fillText((step < 1 ? t.toFixed(2) : t.toFixed(0)) + 's', x + 3, height + 18);
  }
}

// (Re)build the waveform for the current zoom level
function buildWaveform() {
  canvas.width = Math.min(MAX_CANVAS_WIDTH, Math.floor(container.clientWidth * zoomLevel));
  drawWaveformImage();
  redraw();
}

// One colored marker per pad, at its start point (only the ones in view)
function drawMarkers(left, right) {
  const markerHeight = canvas.height - RULER_HEIGHT;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';

  pads.forEach((pad, index) => {
    const x = (pad.startTime / sampleBuffer.duration) * canvas.width;
    if (x < left - 25 || x > right + 25) return;        // not in view

    const isSelected = pad === selectedPad;
    const flagX = Math.min(x, canvas.width - 20);
    const flagY = 4 + (index % 4) * 18;                 // stagger the flags so they do not overlap

    ctx.globalAlpha = isSelected ? 1 : 0.6;
    ctx.fillStyle = pad.color;
    ctx.fillRect(x, 0, isSelected ? 3 : 2, markerHeight);
    ctx.fillRect(flagX, flagY, 20, 16);
    ctx.fillStyle = '#111';
    ctx.fillText(pad.key.toUpperCase(), flagX + 10, flagY + 12);
  });

  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// Where is the playhead right now? (in seconds, or null when nothing plays)
function getPlayheadPosition() {
  if (!currentSource || !sampleBuffer) return null;

  const position = playFrom + (audioContext.currentTime - playStartedAt) * playRate;
  if (position > sampleBuffer.duration) return null;
  return position;
}

// A white line that moves while the sound plays
function drawPlayhead() {
  const position = getPlayheadPosition();
  if (position === null) return;

  const x = (position / sampleBuffer.duration) * canvas.width;
  ctx.fillStyle = 'white';
  ctx.fillRect(x, 0, 2, canvas.height - RULER_HEIGHT);
}

// When zoomed in and playing: scroll so the playhead stays in the middle of the frame
function followPlayhead() {
  if (zoomLevel <= 1 || !isPlaying()) return;

  const position = getPlayheadPosition();
  if (position === null) return;

  const x = (position / sampleBuffer.duration) * canvas.width;
  container.scrollLeft = x - container.clientWidth / 2;
}

// Draw one frame. Only the part you can see is drawn, so zooming in does not make it slower.
function drawFrame() {
  if (!sampleBuffer) {
    ctx.fillStyle = '#16161d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#777';
    ctx.font = '16px sans-serif';
    ctx.fillText('Choose an mp3 file to see the waveform', 20, canvas.height / 2);
    return;
  }

  followPlayhead();

  const left = Math.floor(container.scrollLeft);
  const width = Math.min(Math.ceil(container.clientWidth), canvas.width - left);

  ctx.drawImage(waveImage, left, 0, width, canvas.height, left, 0, width, canvas.height);
  drawMarkers(left, left + width);
  drawPlayhead();
}

// Runs every frame, but only draws when something changed or a sound is playing
function render() {
  updatePlayPauseButton();

  if (rebuildNeeded) {                                  // zoom changed (at most once per frame)
    rebuildNeeded = false;
    buildWaveform();
    container.scrollLeft = rebuildCenter * canvas.width - container.clientWidth / 2;
  }

  if (needsRedraw || isPlaying()) {
    needsRedraw = false;
    drawFrame();
  }

  requestAnimationFrame(render);
}

container.onscroll = redraw;                            // scrolled: draw the new part

// ---------- Zoom ----------
const zoomSlider = document.getElementById('zoom');
const zoomValue = document.getElementById('zoom-value');

function setZoom(value) {
  zoomLevel = Math.min(8, Math.max(1, Number(value)));
  zoomSlider.value = zoomLevel;
  zoomValue.textContent = zoomLevel + 'x';

  if (!sampleBuffer) return;

  // Remember what must stay in the middle: the playhead, or else the middle of the view.
  // The waveform itself is rebuilt in the next frame, so dragging the slider stays smooth.
  if (!rebuildNeeded) {
    const position = getPlayheadPosition();
    rebuildCenter = position !== null
      ? position / sampleBuffer.duration
      : (container.scrollLeft + container.clientWidth / 2) / canvas.width;
  }
  rebuildNeeded = true;
}

zoomSlider.oninput = () => setZoom(zoomSlider.value);
document.getElementById('zoom-out').onclick = () => setZoom(zoomLevel - 0.5);
document.getElementById('zoom-in').onclick = () => setZoom(zoomLevel + 0.5);

// The window got a different size: fit the waveform to the container again
let resizeTimer = null;
window.onresize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (sampleBuffer) {
      buildWaveform();
    } else {
      canvas.width = container.clientWidth;
      redraw();
    }
  }, 150);
};

// ---------- Click in the waveform: set the start point of the selected pad ----------
canvas.onclick = (event) => {
  if (!sampleBuffer) return;

  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * canvas.width / rect.width;

  selectedPad.setStartTime((x / canvas.width) * sampleBuffer.duration);
  updateStartLabels();
  selectedPad.play();   // play it so you hear where it starts
};

render();               // start the drawing loop


// ---------- 4. BPM finder ----------

// Lets the page breathe between two heavy steps, so sounds and buttons never wait for the analysis
const nextTick = () => new Promise((resolve) => setTimeout(resolve, 0));

let analysisId = 0;     // a new file makes the older analysis stop

// How well does the loudness pattern match itself, shifted by "lag" blocks?
function correlationAtLag(values, lag) {
  const whole = Math.floor(lag);
  const fraction = lag - whole;
  let sum = 0;
  let count = 0;

  for (let i = 0; i + whole + 1 < values.length; i++) {
    const shifted = values[i + whole] * (1 - fraction) + values[i + whole + 1] * fraction;
    sum += values[i] * shifted;
    count++;
  }
  return count > 0 ? sum / count : 0;
}

function findBpm(buffer) {
  const data = buffer.getChannelData(0);
  const hop = 256;                                       // block size
  const framesPerSecond = buffer.sampleRate / hop;
  const maxSamples = Math.min(data.length, buffer.sampleRate * 60);   // first 60 s only

  // 1. loudness of every small block
  const energy = [];
  for (let start = 0; start + hop <= maxSamples; start += hop) {
    let sum = 0;
    for (let i = start; i < start + hop; i++) sum += data[i] * data[i];
    energy.push(Math.sqrt(sum / hop));
  }
  if (energy.length < framesPerSecond * 4) return null;  // too short for a BPM

  // 2. onsets: only the moments where it gets louder
  const onset = energy.map((value, i) => (i === 0 ? 0 : Math.max(0, value - energy[i - 1])));
  const mean = onset.reduce((a, b) => a + b, 0) / onset.length;
  const centered = onset.map((v) => v - mean);

  // 3. try every tempo from 70 to 180 BPM, keep the best match
  let bestBpm = null;
  let bestScore = 0;
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const lag = 60 * framesPerSecond / bpm;
    const score = correlationAtLag(centered, lag);
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }
  return bestBpm ? Math.round(bestBpm) : null;
}

// ---------- Key finder ----------
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Krumhansl-Schmuckler profiles: how important each note is in a major / minor key
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

// How much energy is there at one frequency? (Goertzel algorithm)
function energyAtFrequency(block, freq, sampleRate) {
  const coeff = 2 * Math.cos(2 * Math.PI * freq / sampleRate);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < block.length; i++) {
    const s0 = block[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2));
}

// How similar are two lists of 12 numbers? (-1 to 1)
function similarity(a, b) {
  const meanA = a.reduce((x, y) => x + y, 0) / a.length;
  const meanB = b.reduce((x, y) => x + y, 0) / b.length;
  let top = 0;
  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < a.length; i++) {
    top += (a[i] - meanA) * (b[i] - meanB);
    sumA += (a[i] - meanA) ** 2;
    sumB += (b[i] - meanB) ** 2;
  }
  return top / Math.sqrt(sumA * sumB);
}

// This one is slow, so it works block by block and gives the page a break after each block
async function findKey(buffer, id) {
  const data = buffer.getChannelData(0);
  const size = 16384;
  if (data.length < size) return null;

  const hann = new Float32Array(size);                   // smooths the edges of each block
  for (let i = 0; i < size; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1));

  // 1. measure the 12 notes (C to B) in 30 blocks spread over the file
  const chroma = new Array(12).fill(0);
  const block = new Float32Array(size);
  const blocks = 30;

  for (let b = 0; b < blocks; b++) {
    if (id !== analysisId) return null;                  // a new file was loaded: stop

    const start = Math.floor(b * (data.length - size) / (blocks - 1));
    for (let i = 0; i < size; i++) block[i] = data[start + i] * hann[i];

    for (let midi = 48; midi <= 95; midi++) {            // C3 up to B6
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      chroma[midi % 12] += energyAtFrequency(block, freq, buffer.sampleRate);
    }
    await nextTick();
  }
  if (chroma.every((v) => v === 0)) return null;

  // 2. compare with all 24 keys (12 major + 12 minor)
  let bestName = null;
  let bestScore = -Infinity;
  for (let root = 0; root < 12; root++) {
    const major = chroma.map((_, pc) => MAJOR_PROFILE[(pc - root + 12) % 12]);
    const minor = chroma.map((_, pc) => MINOR_PROFILE[(pc - root + 12) % 12]);

    const majorScore = similarity(chroma, major);
    const minorScore = similarity(chroma, minor);

    if (majorScore > bestScore) { bestScore = majorScore; bestName = NOTE_NAMES[root] + ' major'; }
    if (minorScore > bestScore) { bestScore = minorScore; bestName = NOTE_NAMES[root] + ' minor'; }
  }
  return bestName;
}

// ---------- Show BPM + key, and the tempo slider ----------
const bpmValue = document.getElementById('bpm-value');
const keyValue = document.getElementById('key-value');
const bpmSlider = document.getElementById('bpm-slider');
const bpmSliderValue = document.getElementById('bpm-slider-value');

async function analyseSample() {
  const id = ++analysisId;
  tempoRatio = 1;
  detectedBpm = null;
  detectedKey = null;
  bpmSlider.disabled = true;
  bpmValue.textContent = 'analysing...';
  keyValue.textContent = 'analysing...';

  await nextTick();                                      // let the page update first
  if (id !== analysisId) return;

  const bpm = findBpm(sampleBuffer);
  await nextTick();
  if (id !== analysisId) return;

  const key = await findKey(sampleBuffer, id);
  if (id !== analysisId) return;                         // a newer file is being analysed

  detectedBpm = bpm;
  detectedKey = key;
  keyValue.textContent = key || '–';

  if (bpm) {
    bpmValue.textContent = bpm;
    bpmSlider.min = Math.round(bpm * 0.5);
    bpmSlider.max = Math.round(bpm * 1.5);
    bpmSlider.value = bpm;
    bpmSlider.disabled = false;
    bpmSliderValue.textContent = bpm;
  } else {
    bpmValue.textContent = '–';
    bpmSliderValue.textContent = '–';
  }
}

bpmSlider.oninput = () => {
  tempoRatio = Number(bpmSlider.value) / detectedBpm;
  bpmSliderValue.textContent = bpmSlider.value;
  updateLiveSource();                                    // change the speed of the sound that is playing
};


// ---------- 5. Loading an mp3 ----------

// arrayBuffer: the raw mp3 data
// title:       the name to show
async function useSample(arrayBuffer, title) {
  const fileName = document.getElementById('file-name');
  stopCurrentSource();                                   // stop what is playing

  try {
    sampleBuffer = await audioContext.decodeAudioData(arrayBuffer);
  } catch (error) {
    console.error('Could not read this file:', error);
    fileName.textContent = 'Could not read this file';
    return;
  }

  // spread the start points evenly, so the markers do not start on top of each other
  pads.forEach((pad, index) => {
    pad.setStartTime(index * sampleBuffer.duration / pads.length);
    setPadPitch(pad, 0);
  });
  setMasterPitch(0);

  computeBasePeaks(sampleBuffer);
  container.scrollLeft = 0;
  buildWaveform();
  updateStartLabels();
  fileName.textContent = title + ' (' + sampleBuffer.duration.toFixed(1) + ' s)';

  analyseSample();                                       // find the BPM and key in the background
}

document.getElementById('file').onchange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const data = await file.arrayBuffer();                 // read the file
  await useSample(data, file.name);
};


// ---------- 6. Input: keyboard and ESP32 ----------

// Play by name (used by the ESP32)
function playSound(name) {
  const pad = padsByName[name];
  if (pad) pad.play();
}

// Keyboard: D F J K C V N M
document.onkeydown = (event) => {
  if (event.repeat) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;   // so Cmd+C and Cmd+V do not play a pad

  const pad = padsByKey[event.key.toLowerCase()];
  if (pad) pad.play();
};

// ---------- Status dot ----------
const dot = document.getElementById('dot');
const statusText = document.getElementById('status-text');

function setConnected(isConnected) {
  dot.classList.toggle('on', isConnected);
  statusText.textContent = isConnected ? 'Device connected' : 'Device not connected';
}

// ---------- Connect to the ESP32 ----------
let deviceBusy = false;   // true while connecting or connected, so a second click does nothing

async function connectToDevice() {
  if (deviceBusy) return;
  if (!('serial' in navigator)) {
    statusText.textContent = 'Use Chrome or Edge';
    return;
  }

  deviceBusy = true;
  audioContext.resume();                                 // this click allows sound, so the first hit has no delay

  try {
    const port = await navigator.serial.requestPort();   // you pick the ESP32
    await port.open({ baudRate: 115200 });               // same speed as in the .ino
    setConnected(true);

    const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';                                     // text that is not a full line yet

    while (true) {
      const result = await reader.read();                // wait for data from the ESP32
      if (result.done) break;

      buffer += result.value;
      const lines = buffer.split('\n');
      buffer = lines.pop();                              // the last piece may be half a line: keep it

      for (const line of lines) {
        const name = line.trim();                        // "kick\r" becomes "kick"
        if (name) playSound(name);
      }
    }
  } catch (error) {
    console.error('Connection error:', error);
  }

  setConnected(false);
  deviceBusy = false;
}

document.getElementById('connect').onclick = connectToDevice;