const classicLines = [
  'I am a professional and I take my career very seriously.',
  'The quiet confidence of a person who has absolutely no idea what is happening.',
  'My keyboard and I are currently exploring our creative differences.',
  'A perfectly ordinary day to make some exceptionally questionable music.',
  'Success is simply a series of mistakes played at the right tempo.'
];
const wordBank = {
  subjects: ['The pianist', 'My keyboard', 'A nervous metronome', 'The conductor', 'Our tuba player', 'A confident beginner', 'The entire string section', 'My left hand', 'A suspicious cello', 'The audience', 'An ambitious triangle', 'The drummer'],
  verbs: ['politely ignores', 'confidently misreads', 'accidentally invents', 'carefully rehearses', 'loudly questions', 'quietly negotiates with', 'dramatically abandons', 'secretly practices', 'bravely improvises over', 'gently apologizes to'],
  objects: ['the sheet music', 'every single rest', 'a brand new genre', 'the key of C', 'the final chorus', 'an imaginary audience', 'the tempo marking', 'three wrong notes', 'the grand finale', 'a very long pause'],
  endings: ['before lunch.', 'with great confidence.', 'at the worst possible moment.', 'for no clear reason.', 'in perfect rhythm.', 'while the critics take notes.', 'and calls it jazz.', 'one beat too early.', 'without any regrets.', 'during the quiet part.']
};
// Target word counts for each length setting; sentences are added until the target is reached.
const lengthTargets = { short: 10, medium: 25, long: 50 };
let promptLength = 'medium';
const pick = list => list[Math.floor(Math.random() * list.length)];
function makeSentence() {
  if (Math.random() < .25) return pick(classicLines);
  return `${pick(wordBank.subjects)} ${pick(wordBank.verbs)} ${pick(wordBank.objects)} ${pick(wordBank.endings)}`;
}
function generatePrompt(previous = '') {
  const target = lengthTargets[promptLength];
  for (let tries = 0; tries < 5; tries++) {
    const sentences = [];
    let words = 0;
    while (words < target) {
      const sentence = makeSentence();
      if (sentences.includes(sentence)) continue;
      sentences.push(sentence);
      words += sentence.split(' ').length;
    }
    const text = sentences.join(' ');
    if (text !== previous) return text;
  }
  return makeSentence();
}

// User-uploaded scripts: split into passages sized by the length setting, played in order.
const SCRIPT_KEY = 'typescore-script-v1';
const MAX_SCRIPT_BYTES = 500 * 1024;
let script = null, scriptPassages = [], scriptPos = 0;
function normalizeScript(text) {
  return text
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‍﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function splitScript(text) {
  const target = lengthTargets[promptLength];
  const passages = [];
  let current = [];
  const flush = () => { if (current.length) passages.push(current.join(' ')); current = []; };
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    const words = sentence.split(' ');
    // Break up very long unpunctuated runs so a passage stays near the target size.
    for (let i = 0; i < words.length; i += target * 2) {
      current.push(...words.slice(i, i + target * 2));
      if (current.length >= target) flush();
    }
  }
  flush();
  return passages;
}
function updateScriptInfo() {
  $('script-info').textContent = script
    ? `${script.name.toUpperCase()} · PART ${((scriptPos - 1 + scriptPassages.length) % scriptPassages.length) + 1}/${scriptPassages.length}`
    : '';
  $('clear-script').hidden = !script;
}
function nextPrompt(previous) {
  if (!scriptPassages.length) return generatePrompt(previous);
  const passage = scriptPassages[scriptPos % scriptPassages.length];
  scriptPos = (scriptPos % scriptPassages.length) + 1;
  return passage;
}
function setScript(value) {
  script = value;
  scriptPassages = script ? splitScript(script.text) : [];
  scriptPos = 0;
  try {
    if (script) localStorage.setItem(SCRIPT_KEY, JSON.stringify(script));
    else localStorage.removeItem(SCRIPT_KEY);
  } catch {}
}
try {
  const saved = JSON.parse(localStorage.getItem(SCRIPT_KEY) || 'null');
  if (saved && typeof saved.text === 'string' && saved.text) setScript({ name: String(saved.name || 'script'), text: saved.text });
} catch {}
const genres = ['Experimental Jazz Accident', 'Aggressively Ambient', 'Baroque and Confused', 'Keyboard Concerto in Why', 'Contemporary Finger Trouble', 'Unscheduled Percussion'];
const $ = id => document.getElementById(id);
let duration = 30, promptIndex = 0, prompt = '', startedAt = 0, interval = null, strokes = [], attempts = 0, mistakes = 0, finished = false, audioContext, playbackTimers = [];
const input = $('typing-input');
const stage = $('typing-area');
const comboStat = $('combo-stat');
let streak = 0;
let previousInput = '';
let soundEnabled = true;
let feedbackTimer;
const backgroundPlaylist = [
  ['ave-maria.mp3', 'Ave Maria (Franz Schubert), sung by Dorothea Fayne with Uwe Streibel on piano',
    'https://commons.wikimedia.org/wiki/File:Franz_Schubert_-_Ellens_dritter_Gesang.oga', 'CC BY 3.0',
    'https://creativecommons.org/licenses/by/3.0/'],
  ['downhearted-blues.mp3', 'Downhearted Blues, sung by Bessie Smith',
    'https://commons.wikimedia.org/wiki/File:Bessie_Smith_-_Downhearted_Blues_(1923).ogg', 'Public domain',
    'https://creativecommons.org/publicdomain/mark/1.0/']
];
const backgroundTrack = new Audio();
backgroundTrack.loop = true;
backgroundTrack.volume = .12;
backgroundTrack.preservesPitch = false;
backgroundTrack.webkitPreservesPitch = false;
let pitchReset;
let remainingTracks = [];
let currentTrack;

function chooseBackgroundTrack() {
  if (!remainingTracks.length) remainingTracks = [...backgroundPlaylist];
  const choices = remainingTracks.filter(track => track !== currentTrack);
  currentTrack = pick(choices);
  remainingTracks.splice(remainingTracks.indexOf(currentTrack), 1);
  const [file, title, source, license, licenseUrl] = currentTrack;

  stopAmbientMusic();
  backgroundTrack.src = file;
  $('music-title').textContent = title;
  if (source) $('music-title').href = source;
  else $('music-title').removeAttribute('href');
  $('music-license').textContent = license || 'Local file';
  if (licenseUrl) $('music-license').href = licenseUrl;
  else $('music-license').removeAttribute('href');
  startAmbientMusic();
}

function startAmbientMusic() {
  if (!soundEnabled || !backgroundTrack.paused) return;
  backgroundTrack.play().catch(error => {
    if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
      console.warn('Background music unavailable:', error);
    }
  });
}

function resetBackgroundPitch() {
  clearTimeout(pitchReset);
  backgroundTrack.playbackRate = 1;
}

function stopAmbientMusic() {
  backgroundTrack.pause();
  resetBackgroundPitch();
}

function warpBackgroundMusic(key, wrong) {
  if (backgroundTrack.paused) return;
  const bends = [.84, .94, 1.09, 1.19];
  backgroundTrack.playbackRate = wrong ? .72 : bends[hashString(key) % bends.length];
  clearTimeout(pitchReset);
  pitchReset = setTimeout(resetBackgroundPitch, 160);
}

const INSTRUMENT_KEY = 'typescore-instrument-v1';
let instrument = 'weird';
try { if (localStorage.getItem(INSTRUMENT_KEY) === 'classic') instrument = 'classic'; } catch {}

// --- Weird instrument: meaningless synthesized noises, deterministic per key so replays match. ---
let weirdBus, noiseBuffer;
function hashString(text) { let h = 2166136261; for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function seededRandom(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function weirdSound(key, wrong) {
  const ctx = audioContext, now = ctx.currentTime;
  if (!weirdBus) {
    weirdBus = ctx.createDynamicsCompressor();
    weirdBus.threshold.value = -18; weirdBus.ratio.value = 6;
    weirdBus.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const rand = seededRandom(hashString(key + (wrong ? '!' : '')));
  const between = (lo, hi) => lo + rand() * (hi - lo);
  const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, now); return o; };
  const envelope = (peak, length, attack = .008, delay = 0) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, now + delay);
    g.gain.exponentialRampToValueAtTime(peak, now + delay + attack);
    g.gain.exponentialRampToValueAtTime(.0001, now + delay + length);
    g.connect(weirdBus);
    return g;
  };
  const run = (nodes, length, delay = 0) => nodes.forEach(n => { n.start(now + delay); n.stop(now + delay + length + .05); });
  const lfo = (freq, depth, target) => { const o = osc('sine', freq), g = ctx.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); return o; };
  const noise = () => { const n = ctx.createBufferSource(); n.buffer = noiseBuffer; n.loop = true; return n; };

  if (wrong) {
    // Ring-modulated "quack": a buzzy tone chopped by a fast oscillator through a sweeping filter.
    const length = .3, src = osc('sawtooth', between(80, 140)), ring = ctx.createGain(), filter = ctx.createBiquadFilter();
    ring.gain.value = 0; filter.type = 'bandpass'; filter.Q.value = 4;
    filter.frequency.setValueAtTime(1400, now); filter.frequency.exponentialRampToValueAtTime(410, now + length);
    const mod = lfo(between(30, 55), 1, ring.gain);
    src.connect(ring); ring.connect(filter); filter.connect(envelope(.18, length));
    run([src, mod], length);
  } else if (key === ' ') {
    // Deep wobbly bloop.
    const length = .4, o = osc('sine', 320);
    o.frequency.exponentialRampToValueAtTime(40, now + length);
    const wobble = lfo(9, 25, o.frequency);
    o.connect(envelope(.3, length));
    run([o, wobble], length);
  } else if (key === 'Backspace') {
    // Sucked-backwards whoosh.
    const length = .3, n = noise(), filter = ctx.createBiquadFilter(), o = osc('triangle', 140);
    filter.type = 'bandpass'; filter.Q.value = 6;
    filter.frequency.setValueAtTime(200, now); filter.frequency.exponentialRampToValueAtTime(4000, now + length);
    o.frequency.exponentialRampToValueAtTime(900, now + length);
    n.connect(filter); filter.connect(envelope(.25, length, length * .8));
    o.connect(envelope(.06, length, length * .8));
    run([n, o], length);
  } else if (key === 'Enter') {
    // Inharmonic gong from another planet.
    const length = 1.8, base = 98;
    [1, 1.47, 2.31, 3.17, 4.42].forEach((ratio, i) => {
      const o = osc('sine', base * ratio);
      const shimmer = lfo(between(3, 7), base * ratio * .02, o.frequency);
      o.connect(envelope(.12 / (i + 1), length - i * .2, .004));
      run([o, shimmer], length);
    });
  } else {
    const kind = Math.floor(rand() * 6);
    if (kind === 0) {
      // Gibberish alien syllable: a buzzy voice gliding between two vowel shapes.
      const vowels = [[800, 1150], [400, 1600], [350, 2300], [450, 800], [325, 700], [600, 1900]];
      const from = vowels[Math.floor(rand() * vowels.length)], to = vowels[Math.floor(rand() * vowels.length)];
      const length = between(.12, .20), f0 = between(180, 340), src = osc('sawtooth', f0);
      src.frequency.exponentialRampToValueAtTime(f0 * between(.7, 1.4), now + length);
      const out = envelope(.24, length, .02);
      from.forEach((freq, i) => {
        const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 9;
        filter.frequency.setValueAtTime(freq, now); filter.frequency.exponentialRampToValueAtTime(to[i], now + length);
        src.connect(filter); filter.connect(out);
      });
      run([src], length);
    } else if (kind === 1) {
      // Metallic FM warble with an odd carrier/modulator ratio.
      const length = between(.18, .32), fc = between(180, 800), carrier = osc('sine', fc);
      const mod = osc('sine', fc * [1.41, 2.73, .53, 3.7][Math.floor(rand() * 4)]), index = ctx.createGain();
      index.gain.setValueAtTime(fc * between(.7, 1.8), now); index.gain.exponentialRampToValueAtTime(1, now + length);
      mod.connect(index); index.connect(carrier.frequency); carrier.connect(envelope(.12, length));
      run([carrier, mod], length);
    } else if (kind === 2) {
      // Glitchy computer chatter: random pitch steps.
      const steps = 4 + Math.floor(rand() * 3), stepLength = .022, o = osc('triangle', 400);
      for (let i = 0; i < steps; i++) o.frequency.setValueAtTime(between(350, 1250), now + i * stepLength);
      const filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 300;
      o.connect(filter); filter.connect(envelope(.05, steps * stepLength, .002));
      run([o], steps * stepLength);
    } else if (kind === 3) {
      // Cartoon boing.
      const length = .32, o = osc('sine', between(500, 1200));
      o.frequency.exponentialRampToValueAtTime(between(60, 120), now + length);
      const wobble = lfo(between(14, 24), between(20, 60), o.frequency);
      o.connect(envelope(.16, length, .004));
      run([o, wobble], length);
    } else if (kind === 4) {
      // Bubbles.
      [0, between(.05, .09)].forEach(delay => {
        const o = ctx.createOscillator(), start = between(150, 400);
        o.frequency.setValueAtTime(start, now + delay);
        o.frequency.exponentialRampToValueAtTime(start * between(3, 6), now + delay + .08);
        o.connect(envelope(.14, .1, .004, delay));
        run([o], .1, delay);
      });
    } else {
      // Robot burble: square wave ring-modulated by an audio-rate oscillator.
      const length = between(.15, .25), src = osc('square', between(110, 320)), ring = ctx.createGain(), filter = ctx.createBiquadFilter();
      ring.gain.value = 0; filter.type = 'lowpass'; filter.frequency.value = 2200;
      const mod = lfo(between(50, 420), 1, ring.gain);
      src.connect(ring); ring.connect(filter); filter.connect(envelope(.06, length));
      run([src, mod], length);
    }
  }
}

function sound(key, wrong = false, voice = instrument) {
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    if (voice === 'weird') { weirdSound(key, wrong); return; }
    const now = audioContext.currentTime;
    function tone(freq, length, type = 'sine', volume = .1, endFreq = freq, delay = 0) {
      const osc = audioContext.createOscillator(), gain = audioContext.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, now + delay); osc.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq), now + delay + length);
      gain.gain.setValueAtTime(.0001, now + delay); gain.gain.exponentialRampToValueAtTime(volume, now + delay + .01); gain.gain.exponentialRampToValueAtTime(.0001, now + delay + length);
      osc.connect(gain); gain.connect(audioContext.destination); osc.start(now + delay); osc.stop(now + delay + length + .01);
    }
    if (wrong) { tone(170,.22,'sawtooth',.045,110); tone(233,.22,'square',.025,190); }
    else if (key === ' ') tone(125,.18,'sine',.2,42);
    else if (key === 'Backspace') { tone(340,.18,'sawtooth',.04,260); tone(240,.35,'sawtooth',.04,120,.16); }
    else if (key === 'Enter') { tone(185,.8,'sine',.12,175); tone(281,.65,'triangle',.05,270); tone(493,.55,'sine',.04,470); }
    else { const scale = [0,2,4,5,7,9,11,12,14,16,17,19,21,23,24]; const code = key.toLowerCase().charCodeAt(0) || 97; tone(220 * Math.pow(2, scale[Math.abs(code - 97) % scale.length] / 12), .2, 'triangle', .07); }
  } catch (error) { console.warn('Audio unavailable:', error); }
}
function clearFeedback() {
  clearTimeout(feedbackTimer);
  delete stage.dataset.feedback;
  delete comboStat.dataset.feedback;
}

function showFeedback(feedback) {
  clearFeedback();
  // Restart the pulse even when consecutive keystrokes have the same outcome.
  void stage.offsetWidth;
  stage.dataset.feedback = feedback;
  comboStat.dataset.feedback = feedback;
  feedbackTimer = setTimeout(clearFeedback, 220);
}

function renderPrompt() {
  const typed = $('typing-input').value;
  $('prompt').replaceChildren(...Array.from(prompt, (char, i) => { const span = document.createElement('span'); span.textContent = char; if (i < typed.length) span.className = typed[i] === char ? 'correct' : 'incorrect'; else if (i === typed.length) span.className = 'current'; return span; }));
}
function metrics() {
  const typed = $('typing-input').value;
  const correct = Array.from(typed).filter((c,i) => c === prompt[i]).length;
  const elapsed = Math.max((performance.now() - startedAt) / 60000, 1/60000);
  return { wpm: startedAt ? Math.round(correct / 5 / elapsed) : 0, accuracy: attempts ? Math.round((attempts - mistakes) / attempts * 100) : 100 };
}
function updateStats() {
  const elapsed = startedAt ? (performance.now() - startedAt) / 1000 : 0;
  const remaining = Math.max(0, duration - elapsed);
  const left = Math.ceil(remaining);
  $('timer').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const { wpm, accuracy } = metrics();
  $('wpm').innerHTML = `${wpm} <small>WPM</small>`;
  $('accuracy').innerHTML = `${accuracy}<small>%</small>`;
  $('combo').innerHTML = `${streak}<small>×</small>`;
  $('time-fill').style.transform = `scaleX(${remaining / duration})`;
  $('time-fill').classList.toggle('low-time', left <= 5);
  if (startedAt && remaining === 0) finish();
}

function reset(next = false) {
  chooseBackgroundTrack();
  clearInterval(interval);
  clearFeedback();
  startedAt = 0;
  strokes = [];
  attempts = 0;
  mistakes = 0;
  streak = 0;
  finished = false;
  if (next) promptIndex++;
  if (next || !prompt) prompt = nextPrompt(prompt);
  updateScriptInfo();
  $('test-number').textContent = String(promptIndex + 1).padStart(2, '0');
  $('accessible-prompt').textContent = prompt;
  input.value = '';
  previousInput = '';
  input.disabled = false;
  $('status').textContent = 'START TYPING TO PLAY';
  renderPrompt();
  updateStats();
}

async function finish() {
  if (finished || !startedAt) return; finished = true; clearInterval(interval); $('typing-input').disabled = true;
  const m = metrics(), musicality = Math.floor(Math.random()*10)+1, genre = genres[Math.floor(Math.random()*genres.length)];
  $('result-wpm').textContent = m.wpm; $('result-accuracy').textContent = `${m.accuracy}%`; $('result-musicality').textContent = `${musicality}/10`; $('result-genre').textContent = genre;
  const recording = strokes;
  $('result-caption').textContent = 'Saving your recording…';
  showView('results');
  $('results-heading').focus();
  try {
    await saveRun({ prompt, wpm: m.wpm, accuracy: m.accuracy, musicality, genre, instrument, keystrokes: recording });
    if (strokes === recording) $('result-caption').textContent = 'Your recording is ready in the discography.';
    if ($('discography-view').hidden) await refreshCount();
    else await renderAlbums();
  } catch (error) {
    console.error('Could not save recording', error);
    if (strokes === recording) $('result-caption').textContent = 'Your performance could not be saved in this browser.';
  }
}
function showView(view) {
  for (const name of ['practice', 'results', 'discography']) {
    $(name + '-view').hidden = name !== view;
  }
  for (const name of ['practice', 'discography']) {
    const link = $(name + '-link');
    const active = name === (view === 'discography' ? 'discography' : 'practice');
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (view === 'discography') renderAlbums();
}

function stopPlayback() { playbackTimers.forEach(clearTimeout); playbackTimers = []; document.querySelectorAll('.play-button').forEach(b => b.textContent = '▶ PLAY'); }
function albumDate(run) {
  const parsed = new Date(run.createdAt);
  const when = Number.isNaN(parsed.getTime()) ? 'DATE UNKNOWN' : parsed.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}).toUpperCase();
  // Once renamed, keep the generated genre visible next to the date.
  return run.title && run.genre ? `${run.genre.toUpperCase()} · ${when}` : when;
}
function albumTitle(run, date) {
  const row = document.createElement('div'); row.className = 'album-title-row';
  const title = document.createElement('div'); title.className = 'album-title';
  const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'rename-button'; edit.textContent = 'Rename';
  const show = () => {
    const name = run.title || run.genre || 'Untitled composition';
    title.textContent = name;
    edit.setAttribute('aria-label', `Rename ${name}`);
    edit.title = 'Rename';
    date.textContent = albumDate(run);
    row.closest('.album')?.querySelector('.play-button')?.setAttribute('aria-label', `Play ${name}`);
    row.replaceChildren(title, edit);
  };
  edit.onclick = () => {
    const field = document.createElement('input');
    field.className = 'rename-input'; field.maxLength = 80; field.value = title.textContent;
    field.setAttribute('aria-label', 'Recording name');
    row.replaceChildren(field); field.focus(); field.select();
    let done = false;
    const finish = async (save, restoreFocus = true) => {
      if (done) return; done = true;
      const value = field.value.trim();
      if (save && value !== title.textContent) {
        field.disabled = true;
        try { run.title = (await renameRun(run, value)).title || null; }
        catch (error) { console.error('Could not rename recording', error); show(); date.textContent = 'RENAME FAILED · ' + albumDate(run); if (restoreFocus) edit.focus(); return; }
      }
      show(); if (restoreFocus) edit.focus();
    };
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      else if (event.key === 'Escape') { event.preventDefault(); finish(false); }
    });
    field.addEventListener('blur', () => finish(true, false));
  };
  show();
  return row;
}
async function renderAlbums() {
  stopPlayback(); const runs = await loadRuns(); $('nav-count').textContent = runs.length; $('recording-count').textContent = `${runs.length} ${runs.length === 1 ? 'RECORD' : 'RECORDS'}`; const albums = $('albums'); albums.replaceChildren();
  if (!runs.length) { const empty = document.createElement('div'); empty.className = 'empty'; empty.textContent = 'Your first recording is waiting to be made.'; albums.append(empty); return; }
  runs.forEach((run, index) => { const row = document.createElement('article'); row.className = 'album'; const art = document.createElement('div'); art.className = 'album-art'; art.textContent = '♫'; const info = document.createElement('div'); const date = document.createElement('div'); date.className = 'album-date'; info.append(albumTitle(run, date), date); const speed = document.createElement('div'); speed.className = 'album-metric'; speed.textContent = `${run.wpm} WPM`; const accuracy = document.createElement('div'); accuracy.className = 'album-metric'; accuracy.textContent = `${run.accuracy}% ACCURACY`; const play = document.createElement('button'); play.className = 'play-button'; play.textContent = '▶ PLAY'; play.setAttribute('aria-label', `Play ${run.title || run.genre || 'recording'} ${index + 1}`); play.onclick = () => { if (play.textContent === '■ STOP') { stopPlayback(); return; } stopPlayback(); try { audioContext ||= new (window.AudioContext || window.webkitAudioContext)(); if (audioContext.state === 'suspended') audioContext.resume(); } catch (error) { console.warn('Audio unavailable:', error); } play.textContent = '■ STOP'; const keys = Array.isArray(run.keystrokes) ? run.keystrokes : []; keys.forEach(stroke => playbackTimers.push(setTimeout(() => sound(stroke.key, !!stroke.wrong, run.instrument === 'weird' ? 'weird' : 'classic'), Math.max(0, Number(stroke.t) || 0)))); const end = keys.length ? Math.max(...keys.map(k => Number(k.t) || 0)) + 900 : 900; playbackTimers.push(setTimeout(stopPlayback,end)); }; row.append(art,info,speed,accuracy,play); albums.append(row); });
}
async function refreshCount() { $('nav-count').textContent = (await loadRuns()).length; }
function recordStroke(key, wrong = false) {
  if (startedAt) strokes.push({ key, t: Math.round(performance.now() - startedAt), wrong });
  if (soundEnabled) {
    warpBackgroundMusic(key, wrong);
    sound(key, wrong);
  }
}

stage.addEventListener('click', () => input.focus());
input.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    reset();
  } else if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    recordStroke('Enter');
  } else if (event.key === 'Backspace' && !input.value) {
    recordStroke('Backspace');
  }
});

input.addEventListener('input', event => {
  if (event.isComposing) return;
  const value = input.value.replace(/[\r\n]/g, '').slice(0, prompt.length);
  const end = Math.min(input.selectionEnd, value.length);
  const insertedLength = event.inputType?.startsWith('insert') && event.data != null
    ? Math.min(event.data.length, end)
    : Math.max(0, value.length - previousInput.length);
  const start = end - insertedLength;
  if (value !== input.value) input.value = value;

  if (insertedLength) {
    if (!startedAt) {
      startedAt = performance.now();
      $('status').textContent = 'RECORDING';
      interval = setInterval(updateStats, 100);
    }

    let missed = false;
    for (let index = start; index < end; index++) {
      const wrong = value[index] !== prompt[index];
      attempts++;
      if (wrong) {
        mistakes++;
        streak = 0;
        missed = true;
      } else {
        streak++;
      }
      recordStroke(value[index], wrong);
    }
    showFeedback(missed ? 'miss' : 'hit');
  } else if (value.length < previousInput.length) {
    recordStroke('Backspace');
  }

  previousInput = value;
  renderPrompt();
  updateStats();
  if (value === prompt) finish();
});
input.addEventListener('paste', event => event.preventDefault());
input.addEventListener('drop', event => event.preventDefault());

document.querySelectorAll('[data-instrument]').forEach(button => {
  button.setAttribute('aria-pressed', String(button.dataset.instrument === instrument));
  button.onclick = () => {
    instrument = button.dataset.instrument;
    document.querySelectorAll('[data-instrument]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    try { localStorage.setItem(INSTRUMENT_KEY, instrument); } catch {}
    if (soundEnabled) sound('a');
    input.focus();
  };
});
$('sound-toggle').onclick = () => {
  soundEnabled = !soundEnabled;
  if (!soundEnabled) stopAmbientMusic();
  else startAmbientMusic();
  $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
  $('sound-state').textContent = soundEnabled ? 'ON' : 'OFF';
};
$('add-songs').onclick = () => $('song-files').click();
$('song-files').onchange = event => {
  const field = event.currentTarget;
  const songs = [...field.files]
    .filter(file => /\.mp3$/i.test(file.name))
    .map(file => [URL.createObjectURL(file), file.name.replace(/\.mp3$/i, '')]);
  field.value = '';
  if (songs.length) {
    backgroundPlaylist.push(...songs);
    remainingTracks.unshift(...songs);
  }
  $('song-status').textContent = songs.length
    ? `${songs.length} local ${songs.length === 1 ? 'song' : 'songs'} added for this session.`
    : 'Choose an MP3 file to add a song.';
};
$('restart').onclick = () => {
  reset();
  input.focus();
};
$('again').onclick = () => {
  reset(true);
  location.hash = 'practice';
  showView('practice');
  input.focus();
};
document.querySelectorAll('[data-duration]').forEach(button => {
  button.onclick = () => {
    duration = Number(button.dataset.duration);
    document.querySelector('[data-duration][aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    reset();
  };
});
document.querySelectorAll('[data-length]').forEach(button => {
  button.onclick = () => {
    promptLength = button.dataset.length;
    document.querySelector('[data-length][aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    if (script) setScript(script);
    prompt = nextPrompt(prompt);
    reset();
  };
});

$('upload-script').onclick = () => $('script-file').click();
$('script-file').onchange = async () => {
  const file = $('script-file').files[0];
  $('script-file').value = '';
  if (!file) return;
  if (file.size > MAX_SCRIPT_BYTES) { $('script-info').textContent = 'FILE TOO LARGE (MAX 500 KB)'; return; }
  try {
    const text = normalizeScript(await file.text());
    if (!text) { $('script-info').textContent = 'THAT FILE HAS NO TEXT'; return; }
    setScript({ name: file.name.replace(/\.[^.]+$/, ''), text });
    prompt = nextPrompt(prompt);
    reset();
    input.focus();
  } catch (error) {
    console.error('Could not read script', error);
    $('script-info').textContent = 'COULD NOT READ THAT FILE';
  }
};
$('clear-script').onclick = () => {
  setScript(null);
  prompt = generatePrompt(prompt);
  reset();
  input.focus();
};

function navigate() {
  stopPlayback();
  if (location.hash === '#discography') {
    if (startedAt && !finished) reset();
    showView('discography');
  } else {
    if (finished) reset(true);
    showView('practice');
  }
}
document.querySelectorAll('.header a[href="#practice"]').forEach(link => {
  link.addEventListener('click', () => {
    if (finished && location.hash === '#practice') navigate();
  });
});
window.addEventListener('hashchange', navigate);
// Retry playback during a user gesture if the browser blocked autoplay.
window.addEventListener('click', startAmbientMusic, { capture: true });
window.addEventListener('keydown', startAmbientMusic, { capture: true });
reset();
if (location.hash === '#discography') navigate();
else refreshCount();
