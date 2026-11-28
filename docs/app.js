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

function sound(key, wrong = false) {
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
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
  clearInterval(interval);
  clearFeedback();
  startedAt = 0;
  strokes = [];
  attempts = 0;
  mistakes = 0;
  streak = 0;
  finished = false;
  if (next) promptIndex++;
  if (next || !prompt) prompt = generatePrompt(prompt);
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
    await saveRun({ prompt, wpm: m.wpm, accuracy: m.accuracy, musicality, genre, keystrokes: recording });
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
async function renderAlbums() {
  stopPlayback(); const runs = await loadRuns(); $('nav-count').textContent = runs.length; $('recording-count').textContent = `${runs.length} ${runs.length === 1 ? 'RECORD' : 'RECORDS'}`; const albums = $('albums'); albums.replaceChildren();
  if (!runs.length) { const empty = document.createElement('div'); empty.className = 'empty'; empty.textContent = 'Your first recording is waiting to be made.'; albums.append(empty); return; }
  runs.forEach((run, index) => { const row = document.createElement('article'); row.className = 'album'; const art = document.createElement('div'); art.className = 'album-art'; art.textContent = '♫'; const info = document.createElement('div'); const title = document.createElement('div'); title.className = 'album-title'; title.textContent = run.genre || 'Untitled composition'; const date = document.createElement('div'); date.className = 'album-date'; const parsed = new Date(run.createdAt); date.textContent = Number.isNaN(parsed.getTime()) ? 'DATE UNKNOWN' : parsed.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}).toUpperCase(); info.append(title,date); const speed = document.createElement('div'); speed.className = 'album-metric'; speed.textContent = `${run.wpm} WPM`; const accuracy = document.createElement('div'); accuracy.className = 'album-metric'; accuracy.textContent = `${run.accuracy}% ACCURACY`; const play = document.createElement('button'); play.className = 'play-button'; play.textContent = '▶ PLAY'; play.setAttribute('aria-label', `Play ${run.genre || 'recording'} ${index + 1}`); play.onclick = () => { if (play.textContent === '■ STOP') { stopPlayback(); return; } stopPlayback(); try { audioContext ||= new (window.AudioContext || window.webkitAudioContext)(); if (audioContext.state === 'suspended') audioContext.resume(); } catch (error) { console.warn('Audio unavailable:', error); } play.textContent = '■ STOP'; const keys = Array.isArray(run.keystrokes) ? run.keystrokes : []; keys.forEach(stroke => playbackTimers.push(setTimeout(() => sound(stroke.key, !!stroke.wrong), Math.max(0, Number(stroke.t) || 0)))); const end = keys.length ? Math.max(...keys.map(k => Number(k.t) || 0)) + 900 : 900; playbackTimers.push(setTimeout(stopPlayback,end)); }; row.append(art,info,speed,accuracy,play); albums.append(row); });
}
async function refreshCount() { $('nav-count').textContent = (await loadRuns()).length; }
function recordStroke(key, wrong = false) {
  if (startedAt) strokes.push({ key, t: Math.round(performance.now() - startedAt), wrong });
  if (soundEnabled) sound(key, wrong);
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

$('sound-toggle').onclick = () => {
  soundEnabled = !soundEnabled;
  $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
  $('sound-state').textContent = soundEnabled ? 'ON' : 'OFF';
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
    prompt = generatePrompt(prompt);
    reset();
  };
});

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
reset();
if (location.hash === '#discography') navigate();
else refreshCount();
