/* Background music: built-in tracks plus the user's own uploads, all bent live by typing.
   The song starts on your first keystroke and keeps playing through pauses. Typing only changes
   the pitch: every key gives it a weird little bend, a streak raises it, and a typo cracks the
   voice. When you stop typing the song drifts back to normal. Recordings store which song played and where,
   so the discography can replay the song with the same effects.
   Uses the shared `audioContext` and `soundEnabled` from app.js. */

const KEVIN = { source: 'https://incompetech.com', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
const kevin = (file, title, style) => ({ file, title: `“${title}” Kevin MacLeod (incompetech.com)`, style, ...KEVIN });
const BUILT_IN_TRACKS = [
  { file: 'ave-maria.mp3', style: 'classic', title: 'Ave Maria (Franz Schubert), sung by Dorothea Fayne with Uwe Streibel on piano',
    source: 'https://commons.wikimedia.org/wiki/File:Franz_Schubert_-_Ellens_dritter_Gesang.oga', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/' },
  { file: 'downhearted-blues.mp3', style: 'classic', title: 'Downhearted Blues, sung by Bessie Smith',
    source: 'https://commons.wikimedia.org/wiki/File:Bessie_Smith_-_Downhearted_Blues_(1923).ogg', license: 'Public domain', licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/' },
  { file: 'gymnopedie.mp3', style: 'classic', title: 'Gymnopédie No. 1 (Erik Satie)' },
  kevin('monkeys-spinning-monkeys.mp3', 'Monkeys Spinning Monkeys', 'quirky'),
  kevin('sneaky-snitch.mp3', 'Sneaky Snitch', 'quirky'),
  kevin('fluffing-a-duck.mp3', 'Fluffing a Duck', 'quirky'),
  kevin('scheming-weasel.mp3', 'Scheming Weasel (faster version)', 'quirky'),
  kevin('investigations.mp3', 'Investigations', 'quirky'),
  kevin('run-amok.mp3', 'Run Amok', 'quirky'),
  kevin('quirky-dog.mp3', 'Quirky Dog', 'quirky'),
  kevin('hyperfun.mp3', 'Hyperfun', 'pop'),
  kevin('disco-medusae.mp3', 'Disco Medusae', 'pop'),
  kevin('blippy-trance.mp3', 'Blippy Trance', 'pop'),
  kevin('voxel-revolution.mp3', 'Voxel Revolution', 'pop'),
  kevin('neon-laser-horizon.mp3', 'Neon Laser Horizon', 'pop')
].map(track => ({ ...track, id: `builtin:${track.file}`, url: `music/${track.file}` }));

function songContext() {
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  return audioContext;
}

// --- Song storage: uploads in IndexedDB, built-ins fetched from the site, a few decoded in memory. ---
const SongLibrary = (() => {
  let dbPromise;
  const decoded = new Map(), pending = new Map();
  function open() {
    dbPromise ||= new Promise((resolve, reject) => {
      const request = indexedDB.open('typescore-songs', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('songs');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  }
  async function request(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('songs', mode);
      const result = action(tx.objectStore('songs'));
      tx.oncomplete = () => resolve(result.result);
      tx.onerror = () => reject(tx.error);
    });
  }
  function remember(id, buffer) {
    decoded.delete(id);
    decoded.set(id, buffer);
    while (decoded.size > 3) decoded.delete(decoded.keys().next().value); // decoded audio is large
  }
  async function fetchBytes(id) {
    const track = BUILT_IN_TRACKS.find(t => t.id === id);
    if (track) {
      const response = await fetch(track.url);
      if (!response.ok) throw new Error(`Could not load ${track.url}`);
      return response.arrayBuffer();
    }
    // Recordings made before the playlist existed used the bare upload key.
    for (const key of [id, id.replace(/^upload:/, '')]) {
      const record = await request('readonly', store => store.get(key));
      if (record) return record.blob.arrayBuffer();
    }
    return null;
  }
  return {
    save: (id, record) => request('readwrite', store => store.put(record, id)),
    remember,
    /** Decoded audio for a song id, or null if the song is not available in this browser. */
    load(id) {
      if (decoded.has(id)) { const buffer = decoded.get(id); remember(id, buffer); return Promise.resolve(buffer); }
      if (!pending.has(id)) {
        pending.set(id, (async () => {
          try {
            const bytes = await fetchBytes(id);
            if (!bytes) return null;
            const buffer = await songContext().decodeAudioData(bytes);
            remember(id, buffer);
            return buffer;
          } finally { pending.delete(id); }
        })());
      }
      return pending.get(id);
    }
  };
})();

// --- One playing copy of a song plus its effect chain. Live music and replays each get their own. ---
function createSongPlayer(volume = .35) {
  let source = null, nodes = null, startedTime = 0, startOffset = 0, keyTimes = [], crackUntil = 0, baseCents = 0;
  const rate = cents => Math.pow(2, cents / 1200);
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) { const x = i * 2 / curve.length - 1; curve[i] = 81 * x / (1 + 80 * Math.abs(x)); }

  function start(buffer, offset = 0, fadeIn = .4) {
    stop();
    const ac = songContext(), now = ac.currentTime;
    source = ac.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // source ─┬─ dry ──────────────┬─ tone (lowpass) ─ gate (stutter) ─ master ─ speakers
    //         └─ shaper ─ wet (0) ─┘
    const dry = ac.createGain(), shaper = ac.createWaveShaper(), wet = ac.createGain();
    const tone = ac.createBiquadFilter(), gate = ac.createGain(), master = ac.createGain();
    shaper.curve = curve;
    shaper.oversample = '4x';
    wet.gain.value = 0;
    tone.type = 'lowpass';
    tone.frequency.value = 12000;
    master.gain.setValueAtTime(.0001, now);
    master.gain.exponentialRampToValueAtTime(volume, now + fadeIn);
    source.connect(dry); source.connect(shaper); shaper.connect(wet);
    dry.connect(tone); wet.connect(tone); tone.connect(gate); gate.connect(master); master.connect(ac.destination);
    nodes = { dry, wet, tone, gate, master };
    startOffset = offset % buffer.duration;
    source.start(now, startOffset);
    startedTime = now;
    keyTimes = [];
    crackUntil = 0;
    baseCents = 0;
  }

  function stop(fade = .5) {
    if (!source) return;
    const now = audioContext.currentTime, gain = nodes.master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(Math.max(gain.value, .0001), now);
    gain.exponentialRampToValueAtTime(.0001, now + fade);
    source.stop(now + fade + .05);
    source = null;
    nodes = null;
  }

  /** Roughly where in the song playback is now, in seconds (pitch effects make it approximate). */
  function position() {
    if (!source) return 0;
    return (startOffset + audioContext.currentTime - startedTime) % source.buffer.duration;
  }

  function note() { keyTimes.push(performance.now()); }

  function crack() {
    if (!source) return;
    const now = audioContext.currentTime, step = .04;
    crackUntil = performance.now() + 450;
    // Pitch yodels wildly up and down, like a voice breaking.
    const pitch = source.playbackRate;
    pitch.cancelScheduledValues(now);
    [1200, 400, 1500, 100, 1000, -400, 700, -150].forEach((cents, i) => {
      pitch.setValueAtTime(rate(cents + (Math.random() - .5) * 200), now + i * step);
    });
    pitch.setTargetAtTime(1, now + 8 * step, .08);
    // Rasp: swap the clean voice for the distorted one for a moment.
    nodes.wet.gain.cancelScheduledValues(now);
    nodes.wet.gain.setValueAtTime(.9, now);
    nodes.wet.gain.setTargetAtTime(0, now + .25, .08);
    nodes.dry.gain.cancelScheduledValues(now);
    nodes.dry.gain.setValueAtTime(.25, now);
    nodes.dry.gain.setTargetAtTime(1, now + .25, .08);
    // Stutter: chop the sound on and off.
    const gate = nodes.gate.gain;
    gate.cancelScheduledValues(now);
    for (let i = 0; i < 8; i++) gate.setValueAtTime(i % 2 ? .1 : 1, now + i * .03);
    gate.setValueAtTime(1, now + .24);
    nodes.tone.frequency.cancelScheduledValues(now);
    nodes.tone.frequency.setValueAtTime(6000, now);
    nodes.tone.frequency.setTargetAtTime(12000, now + .25, .08);
  }

  /** A quick pitch wobble for one keystroke; each key always bends the same way. */
  function bend(key) {
    if (!source || performance.now() < crackUntil) return;
    let h = 0;
    for (const c of String(key)) h = (h * 31 + c.codePointAt(0)) >>> 0;
    const cents = [-350, -180, 160, 320, -90, 240][h % 6];
    const now = audioContext.currentTime, pitch = source.playbackRate;
    pitch.cancelScheduledValues(now);
    pitch.setValueAtTime(rate(baseCents + cents), now);
    pitch.setTargetAtTime(rate(baseCents), now + .05, .07);
  }

  function update(streak) {
    if (!source) return;
    const t = performance.now();
    keyTimes = keyTimes.filter(k => t - k < 1500);
    // Up to +4 semitones for a long streak; back to normal pitch once typing pauses.
    const target = keyTimes.length ? Math.min(streak, 40) * 10 : 0;
    if (target === baseCents || t < crackUntil) return;
    baseCents = target;
    source.playbackRate.setTargetAtTime(rate(baseCents), audioContext.currentTime, .25);
  }

  /** Back to the plain song, for between rounds. */
  function relax() {
    if (!source) return;
    baseCents = 0;
    keyTimes = [];
    source.playbackRate.setTargetAtTime(1, audioContext.currentTime, .3);
  }

  return { start, stop, position, note, bend, crack, update, relax, get playing() { return !!source; } };
}

// --- The live background music: style picker, playlist, uploads, and round effects. ---
const Music = (() => {
  const MAX_BYTES = 40 * 1024 * 1024;
  const MY_SONGS_KEY = 'typescore-my-songs-v1', STYLE_KEY = 'typescore-music-style-v1';
  const player = createSongPlayer();
  const $id = id => document.getElementById(id);
  let mySongs = [];        // [{ id, name }] uploads kept in IndexedDB
  let style = 'mixed';
  let queue = [], current = null, currentBuffer = null, resumeAt = 0;
  let roundActive = false, roundSong = null, roundStartedAt = 0, ticket = 0;
  try { mySongs = JSON.parse(localStorage.getItem(MY_SONGS_KEY) || '[]').filter(s => s && s.id); } catch {}
  try { style = localStorage.getItem(STYLE_KEY) || 'mixed'; } catch {}
  // Carry over a song uploaded before the playlist existed.
  try {
    const legacy = JSON.parse(localStorage.getItem('typescore-song-v1') || 'null');
    if (legacy?.id && !mySongs.some(s => s.id === legacy.id)) { mySongs.push({ id: legacy.id, name: legacy.name || 'song' }); }
    localStorage.removeItem('typescore-song-v1');
    localStorage.setItem(MY_SONGS_KEY, JSON.stringify(mySongs));
  } catch {}
  if (style === 'mine' && !mySongs.length) style = 'mixed';

  const asTrack = song => ({ id: song.id, title: song.name, style: 'mine', mine: true });
  function pool() {
    const mine = mySongs.map(asTrack);
    if (style === 'mine') return mine;
    if (style === 'mixed') return [...BUILT_IN_TRACKS, ...mine];
    return BUILT_IN_TRACKS.filter(t => t.style === style);
  }
  function saveMySongs() { try { localStorage.setItem(MY_SONGS_KEY, JSON.stringify(mySongs)); } catch {} }

  function showTrack() {
    const title = $id('music-title'), license = $id('music-license');
    title.textContent = current ? current.title : '—';
    if (current?.source) title.href = current.source; else title.removeAttribute('href');
    license.textContent = !current ? '' : current.mine ? 'Your upload' : current.license || 'Source not listed';
    if (current?.licenseUrl) license.href = current.licenseUrl; else license.removeAttribute('href');
    $id('remove-song').hidden = !current?.mine;
    document.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === style)));
    document.querySelector('[data-style="mine"]').disabled = !mySongs.length;
  }
  function status(text) { $id('song-status').textContent = text; }

  /** Make a track current and load it in the background, so it starts instantly on the next key. */
  async function selectTrack(track) {
    pause();
    current = track;
    currentBuffer = null;
    resumeAt = 0;
    showTrack();
    const mine = ++ticket;
    try {
      const buffer = await SongLibrary.load(track.id);
      if (mine !== ticket) return;
      if (!buffer) { status(`“${track.title}” is not available in this browser.`); return; }
      currentBuffer = buffer;
    } catch (error) {
      console.warn('Could not load song:', error);
      if (mine === ticket) status('That song could not be played.');
    }
  }

  /** Next song for the current style, without repeats until the list runs out. */
  function next() {
    const tracks = pool();
    if (!tracks.length) { pause(); current = null; currentBuffer = null; ticket++; showTrack(); return; }
    queue = queue.filter(t => tracks.some(x => x.id === t.id));
    if (!queue.length) queue = [...tracks].sort(() => Math.random() - .5);
    if (queue.length > 1 && queue[0].id === current?.id) queue.push(queue.shift());
    selectTrack(queue.shift());
  }

  /** Called on every keystroke: start the song if needed (it then keeps playing) and bend its pitch. */
  function keystroke(key) {
    if (!soundEnabled) return;
    songContext();
    if (!current) next();
    if (!player.playing && currentBuffer) {
      player.start(currentBuffer, resumeAt, .3);
      // Remember where the song came in during this round, so the replay matches.
      if (roundActive && !roundSong) roundSong = { id: current.id, name: current.title, offset: Math.round(resumeAt * 1000) / 1000, startAt: Math.round(performance.now() - roundStartedAt) };
    }
    player.bend(key);
  }
  /** Stop the song (leaving the typing page or turning sound off); it resumes from here later. */
  function pause() {
    if (!player.playing) return;
    resumeAt = player.position();
    player.stop(.3);
  }

  function roundStart() {
    roundActive = true;
    roundSong = null;
    roundStartedAt = performance.now();
    // A song already playing from the last round carries on; note where this round picks it up.
    if (player.playing && current) roundSong = { id: current.id, name: current.title, offset: Math.round(player.position() * 1000) / 1000, startAt: 0 };
  }
  function roundEnd() { roundActive = false; player.relax(); }
  function update(streak) { if (roundActive) player.update(streak); }

  // Controls
  document.querySelectorAll('[data-style]').forEach(button => {
    button.onclick = () => {
      style = button.dataset.style;
      try { localStorage.setItem(STYLE_KEY, style); } catch {}
      queue = [];
      status('');
      next();
    };
  });
  $id('next-song').onclick = () => { status(''); next(); };
  $id('upload-song').onclick = () => $id('song-file').click();
  $id('song-file').onchange = async event => {
    const field = event.currentTarget, files = [...field.files];
    field.value = '';
    const added = [];
    for (const file of files) {
      if (file.size > MAX_BYTES) { status(`${file.name} is too large (max 40 MB).`); continue; }
      try {
        const buffer = await songContext().decodeAudioData(await file.arrayBuffer());
        const song = { id: `upload:${file.name}|${file.size}|${file.lastModified}`, name: file.name.replace(/\.[^.]+$/, '') };
        SongLibrary.remember(song.id, buffer);
        try { await SongLibrary.save(song.id, { name: song.name, blob: file }); }
        catch (error) { console.warn('Upload kept for this visit only:', error); }
        if (!mySongs.some(s => s.id === song.id)) mySongs.push(song);
        added.push(song);
      } catch (error) {
        console.error('Could not decode song', error);
        status(`${file.name} could not be played.`);
      }
    }
    if (!added.length) return;
    saveMySongs();
    status(`Added ${added.length} ${added.length === 1 ? 'song' : 'songs'} to My songs. It plays when you type.`);
    selectTrack(asTrack(added[0]));
  };
  $id('remove-song').onclick = () => {
    if (!current?.mine) return;
    // The file stays in IndexedDB so old recordings can still replay it.
    mySongs = mySongs.filter(s => s.id !== current.id);
    saveMySongs();
    if (style === 'mine' && !mySongs.length) style = 'mixed';
    status('Removed from My songs.');
    next();
  };
  showTrack();
  next();

  return {
    keystroke, pause, next, roundStart, roundEnd, update,
    note: () => { if (roundActive) player.note(); },
    crack: () => { if (roundActive) player.crack(); },
    get roundSong() { return roundSong; }
  };
})();
