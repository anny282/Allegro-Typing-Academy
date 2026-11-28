# Allegro Typing Academy ♫

**A very serious typing test that turns every keystroke into a (terrible) song.**

It looks like a professional typing assessment: a prompt, a timer, a live WPM counter. But every key plays a sound, the background music bends with how well you type, and every typo makes the singer's voice crack. When you finish, you get a fake "musical evaluation" (*Genre: Experimental Jazz Accident, Musicality 3/10*), and the round is saved as a recording you can replay in your **Discography**.

Built for the Vibe Hackathon (Useless Stream).

---

## Try it

### Option 1: Online (no install)

👉 **https://anny282.github.io/Allegro-Typing-Academy/**

The online version runs entirely in the browser and saves recordings in that browser.

### Option 2: Run the full app locally (with the Java backend)

**You need:** Java 17 or newer, and Maven 3. Check with `java -version` and `mvn -version`.

```sh
git clone https://github.com/anny282/Allegro-Typing-Academy.git
cd Allegro-Typing-Academy/backend
mvn package
java -jar target/typescore.jar
```

Then open **http://localhost:7070** in Chrome, Edge, Firefox or Safari.

- Run the commands from inside `backend/`, because the server serves the website from `../docs` and saves recordings to `backend/runs.json`.
- Stop the server with `Ctrl+C`.
- 🔊 **Turn your sound on.** The whole project is about audio.

---

## 2-minute demo for judges

1. **Click the typing box and start typing the prompt.** Each key makes a sound, the timer starts, and the background song kicks in and keeps playing.
   - Every key gives the song a weird little pitch wobble, so you're "playing" the song as you type.
   - Keep a streak going and the song's pitch slowly rises.
   - Make a typo and the singer's voice cracks (pitch yodel, rasp and stutter).
   - Pause, and the song keeps playing at its normal pitch until you type again.
2. **Finish the prompt or let the timer run out.** You'll see your WPM, accuracy, a fake musicality score and a random genre.
3. Click **"View discography"**, then **▶ PLAY**. Your round replays with the same keystroke timing *and* the same song effects.
4. Click **✎** next to a recording to rename it.
5. Back on the test, try the settings:
   - **INSTRUMENT: Weird** for alien gibberish, boings, bubbles and robot noises. **Classic** for musical notes.
   - **MUSIC: Pop / Quirky / Classic / Mixed** for different background songs. **⏭ Next song** skips.
   - **⇪ Upload script** to type your own text, and **♪ Upload songs** to type over your own music.

---

## Features

| Feature | What it does |
|---|---|
| **Typing test** | 15 / 30 / 60 second timer, live WPM, accuracy and streak counter. Esc restarts. |
| **Generated prompts** | A new funny prompt every round, built from a word bank. **LENGTH: Short / Medium / Long** sets about 10 / 25 / 50 words. |
| **Upload your own script** | Load a `.txt` or `.md` file. It is split into passages that fit the chosen length and played in order, one per round. Curly quotes and dashes are converted so everything can be typed. |
| **Key sounds** | Every key plays a sound. **Classic:** letters on a musical scale, Space is a drum, Backspace is a sad descending sound, Enter is a gong, typos are a dissonant buzz. **Weird:** synthesized gibberish voices, FM warbles, glitch chatter, boings, bubbles and robot burbles. The same key always makes the same sound, so typing sounds like a made-up language. |
| **Reactive background music** | 15 built-in songs in Pop, Quirky and Classic styles. The song starts on your first key and keeps playing; typing only changes its pitch. Every key bends it, a streak raises it, and a typo cracks the voice. |
| **Your own songs** | **♪ Upload songs** adds any audio file (MP3, WAV, M4A…) to *My songs*. Songs are kept in the browser so they survive a refresh and can be replayed. They are never uploaded to a server. |
| **Musical evaluation** | Results screen with WPM, accuracy, a "musicality" score and a random genre such as *Baroque and Confused*. |
| **Discography** | Every round is saved. Replay it with the original keystroke timing, the same instrument, and the same song starting from the same spot with the same effects. Rename any recording. |

---

## How it works

```
Browser (docs/)                                     Java backend (backend/)
──────────────────────────────────────────          ──────────────────────────────
index.html, style.css    page and styling           Javalin web server on :7070
app.js        typing test, prompts, key sounds,      ├─ serves docs/ as the website
              results, discography UI                ├─ GET   /runs        list recordings
music.js      background music engine (Web Audio)    ├─ POST  /runs        save a recording
discography.js  saveRun / loadRuns / renameRun ───►  └─ PATCH /runs/{id}   rename a recording
                (falls back to localStorage)              │
                                                          ▼
                                                     runs.json (Gson)
```

- **Frontend:** plain HTML, CSS and JavaScript with no framework and no build step.
- **Sound:** everything is generated live with the **Web Audio API**: oscillators, filters, FM synthesis, ring modulation, a distortion curve for the voice crack, and playback-rate automation for pitch.
- **Backend:** Java 17, [Javalin](https://javalin.io) 6 and [Gson](https://github.com/google/gson), built with Maven into one runnable jar.
- **Storage:** recordings go to `backend/runs.json`, written atomically (temp file, then rename) inside `synchronized` methods so concurrent saves can't corrupt it.
- **Fallback:** if the Java server isn't running (for example on GitHub Pages), `discography.js` automatically saves to the browser's `localStorage`. Uploaded songs are stored in the browser's IndexedDB.

### API

| Method | Path | Body | Returns |
|---|---|---|---|
| `GET` | `/runs` | none | All recordings, newest first |
| `POST` | `/runs` | Run object (without `id`) | The saved run, with `id` and `createdAt` (`201`) |
| `PATCH` | `/runs/{id}` | `{ "title": "My first banger" }` | The updated run. A blank title resets to the genre name. `404` if the id is not found. |

A recording (run) looks like this:

```json
{
  "id": 1,
  "createdAt": "2026-11-28T02:26:20Z",
  "prompt": "The conductor confidently misreads the tempo marking and calls it jazz.",
  "wpm": 62, "accuracy": 94, "musicality": 3,
  "genre": "Experimental Jazz Accident",
  "title": "My first banger",
  "instrument": "weird",
  "song": { "id": "builtin:hyperfun.mp3", "name": "Hyperfun", "offset": 12.4, "length": 30000, "startAt": 0 },
  "keystrokes": [{ "key": "T", "t": 0, "wrong": false }, { "key": "h", "t": 180, "wrong": false }]
}
```

`keystrokes[].t` is milliseconds since the first key, which is how replays keep the original rhythm. `song.offset` is where in the song (in seconds) the round began.

### Project structure

```
Allegro-Typing-Academy/
├── README.md
├── docs/                         ← website (also what GitHub Pages serves)
│   ├── index.html
│   ├── style.css
│   ├── app.js                    ← typing test, prompts, key sounds, discography
│   ├── music.js                  ← background music + live typing effects
│   ├── discography.js            ← save / load / rename recordings
│   └── music/                    ← built-in songs (see credits below)
└── backend/
    ├── pom.xml
    └── src/main/java/typescore/
        ├── App.java              ← Javalin server and JSON storage
        └── Run.java              ← recording data model
```

---

## Publishing to GitHub Pages

In the GitHub repo, go to **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then branch **`main`** and folder **`/docs`**, and click **Save**. After a minute or two the site is live at the link above.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| No sound | Start typing; music and sounds begin on your first key (browsers block audio until you interact). Check that **Sound** is **ON** in the app and your device volume is up. |
| `Address already in use` on start | Something is already using port 7070, maybe an older copy of the server. Stop it, or on macOS/Linux run `kill $(lsof -ti tcp:7070)`. |
| Recordings missing after switching browser | Online or offline recordings live in that browser's storage. With the Java server, they're in `backend/runs.json`. |
| A replay says **"NO SONG"** | It used an uploaded song that isn't stored in this browser. The key sounds still replay. |
| Page looks outdated | Hard-refresh with `Cmd+Shift+R` (Mac) or `Ctrl+Shift+R` (Windows). |

---

## Team

- **Anny Wang** ([@anny282](https://github.com/anny282))
- **Kaylazheng**

---

## Music credits

The built-in background songs are free to use under the licenses below.

**Kevin MacLeod ([incompetech.com](https://incompetech.com))**, licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/):

- *Pop:* "Hyperfun", "Disco Medusae", "Blippy Trance", "Voxel Revolution", "Neon Laser Horizon"
- *Quirky:* "Monkeys Spinning Monkeys", "Sneaky Snitch", "Fluffing a Duck", "Scheming Weasel (faster version)", "Investigations", "Run Amok", "Quirky Dog"

**Classic:**

- "Ave Maria" (Franz Schubert), sung by Dorothea Fayne with Uwe Streibel on piano, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Franz_Schubert_-_Ellens_dritter_Gesang.oga), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- "Downhearted Blues", sung by Bessie Smith (1923), [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bessie_Smith_-_Downhearted_Blues_(1923).ogg), public domain
- "Gymnopédie No. 1" (Erik Satie)

Songs that users upload stay in their own browser and are never published.
