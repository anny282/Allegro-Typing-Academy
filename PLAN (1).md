# TypeScore™ — Typing Test Symphony

*Vibe Hackathon · Useless Stream · 2-hour build plan · team of 2 · Java + JSON storage*

# 1. Concept

A typing test that looks completely serious (like Monkeytype), but every keystroke plays a terrible sound. Instead of a normal score, the user gets a fake "musical evaluation" of what they just typed.

**The joke:** serious productivity tool on the outside, chaotic symphony on the inside. Never explain the joke — let the sound do it.

# 2. Tech stack

- **Frontend:** plain HTML, CSS and JavaScript in the docs/ folder. No framework.

- **Sound:** Web Audio API oscillators (no files needed), plus optional short .mp3 effects for the funniest sounds (sad trombone, goat, gong).

- **Backend:** Java 17+ with Javalin (a tiny web framework) and Maven.

- **Storage:** one JSON file, runs.json, read and written with Gson. Backup: browser localStorage.

- **Running the demo:** the Java server runs on the demo laptop and also serves the frontend, so everything opens at http://localhost:7070. No cloud hosting needed.

- **Public link:** GitHub Pages hosts the frontend for the submission; there it saves to localStorage only.

# 3. Before the hackathon (setup only)

1.  **Create the GitHub repo:** name it typescore, public, tick "Add a README".

2.  **Clone it:** git clone https://github.com/anny282/typescore.git and add your teammate as a collaborator (Settings → Collaborators).

3.  **Check the rules:** if code must be written during the event, keep the repo empty except the README and PLAN.md.

4.  **Person B: check Java is ready:** java -version (17 or newer) and mvn -version. Install them before the event if missing.

5.  **Prepare assets:** final project name, 3–5 funny prompt sentences, a few free sound effects (freesound.org or pixabay.com/sound-effects).

6.  **Audio check:** bring a speaker or headphones and test the demo laptop's sound.

# 4. Feature list

## Must have (MVP)

- Serious typing-test UI: prompt sentence, input, timer, live WPM counter.

- Every letter key plays a note (map letters to a musical scale).

- Special keys:

  - Space → drum hit

  - Backspace → sad trombone / descending sound

  - Enter → gong

  - Typo (wrong character) → goat scream or dissonant buzz

- Results screen with a fake evaluation, e.g. *"WPM: 62 \| Musicality: 3/10 \| Genre: Experimental Jazz Accident \| Certified Composer of Chaos 🏆"*

- Every run is saved; "My Discography" page lists past runs and replays them as songs.

## Stretch (only if time is left)

- **Instrument modes:** Orchestra / Kazoo Choir / Cat Mode (all meows) / Dial-up Modem.

- **WPM-over-time chart:** "career progress as a composer".

- **Funny prompts:** e.g. "I am a professional and I take my career very seriously."

# 5. Team split (2 people)

- **Person A — Frontend & Sound:** docs/index.html — typing test, sounds, results screen, UI polish. Produces the run object at the end of each test.

- **Person B — Java Backend & Storage:** backend/ and docs/discography.js — Javalin server, runs.json storage, saveRun/loadRuns, "My Discography" page.

## Agree on this in the first 10 minutes (the contract)

Both people build against the same run object and API, so you can work in parallel without waiting for each other:

```
Run object (JSON):
{
  "id": 1,                                   <- set by the server
  "createdAt": "2026-11-28T14:05:00",
  "prompt": "I am a professional and I take my career very seriously.",
  "wpm": 62, "accuracy": 94, "musicality": 3,
  "genre": "Experimental Jazz Accident",
  "keystrokes": [{"key": "I", "t": 0}, {"key": " ", "t": 180}]
}

POST /runs   body: run object (no id)   -> returns saved run with id
GET  /runs   -> list of runs, newest first

JS functions (in discography.js):
  saveRun(run)      loadRuns() -> Promise of list of runs
```

## Repo layout (avoids merge conflicts)

```
typescore/
  docs/                        <- frontend (GitHub Pages serves this folder)
    index.html                 <- Person A
    discography.js             <- Person B
    sounds/                    <- Person A (optional .mp3 files)
  backend/                     <- Person B
    pom.xml
    src/main/java/typescore/App.java
    src/main/java/typescore/Run.java
    runs.json                  <- created automatically (add to .gitignore)
  PLAN.md
```

- Person A only edits docs/index.html and docs/sounds/; Person B edits backend/ and docs/discography.js. Pull often.

- Person A can test saving before the backend is ready: saveRun falls back to localStorage.

## 2-hour timeline

| Time  | Person A — Frontend & Sound                                                            | Person B — Java Backend & Storage                                                                 |
|-----------|--------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|
| 0:00–0:10 | TOGETHER: agree on the run format + API (section 5), create folders, push skeleton         | TOGETHER (same)                                                                                       |
| 0:10–0:40 | Typing test page: prompt, timer, live WPM; every letter plays a note                       | Javalin server: POST /runs, GET /runs, save/load runs.json with Gson; test with curl or the browser   |
| 0:40–1:00 | Special sounds (space, backspace, enter, typo) + results screen with fake musicality score | Javalin serves the docs/ folder, so the whole app opens at localhost:7070; keystrokes saved correctly |
| 1:00–1:20 | Build the finished run object and call saveRun(run) when a test ends                       | "My Discography" page: list past runs + replay button (uses loadRuns)                                 |
| 1:20–1:35 | Polish the UI so it looks extremely serious                                                | saveRun / loadRuns: call the Java API, fall back to localStorage if it is not running                 |
| 1:35–1:50 | Stretch: instrument modes / funnier prompts                                                | Stretch: WPM-over-time chart, delete a run; fix bugs                                                  |
| 1:50–2:00 | TOGETHER: merge, full test on the demo laptop, push (GitHub Pages link), rehearse demo     | TOGETHER (same)                                                                                       |

**Commit after every step** so you never lose work:

```
git add . && git commit -m "add key sounds" && git push
```

# 6. Saving my practice (Java + JSON file)

## How it works

- The server keeps a List\<Run\> in memory. On start-up it reads runs.json (or starts empty if the file does not exist).

- POST /runs: give the run the next id and the current time, add it to the list, write the whole list back to runs.json.

- GET /runs: return the list, newest first.

- Mark the save method synchronized so two saves at once cannot corrupt the file.

- Javalin also serves the docs/ folder as static files, so the page and the API share one address — no CORS problems.

## Fallback (so the demo never breaks)

- saveRun / loadRuns try the Java API first; if it is not running, they use localStorage instead.

- The GitHub Pages version (no Java server) automatically uses localStorage.

## Why run it locally, not in the cloud

- Free hosting (e.g. Render) wipes files written by your server when it restarts, so runs.json would silently reset.

- Java on Render also needs a Dockerfile — extra setup that can break.

- Running on the demo laptop keeps runs.json safe and removes deployment from the 2-hour plan.

# 7. Prompts for the AI assistant

## Person A — first prompt

```
Build docs/index.html: a single-file typing test that looks like Monkeytype.
Every keypress plays a musical note via the Web Audio API (map letters to a
scale). Space plays a drum, backspace plays a sad descending sound, typos
play a dissonant buzz, enter plays a gong. Show a prompt sentence, a timer
and live WPM. Record each keystroke as {key, t} where t is ms since start.
When the test ends, show a results screen with WPM, accuracy, a fake
'musicality' score out of 10 and a random funny genre label. Then build a
run object {prompt, wpm, accuracy, musicality, genre, keystrokes} and call
saveRun(run) from discography.js (include it with a script tag).
Keep the UI clean, minimal and very serious-looking.
```

## Person B — first prompt

```
Create a Java 17 Maven project in backend/ using Javalin and Gson.
Run.java: id, createdAt, prompt, wpm, accuracy, musicality, genre,
keystrokes (list of {key, t}). App.java: on start load runs.json into a
List<Run> (empty if missing). POST /runs assigns the next id and createdAt,
adds the run and writes the whole list to runs.json (synchronized).
GET /runs returns all runs newest first. Serve ../docs as static files and
run on port 7070. Add the exact commands to build and run it.
```

## Person B — second prompt

```
Create docs/discography.js with saveRun(run) and loadRuns(). They call
POST /runs and GET /runs on the same origin; if the request fails (e.g. on
GitHub Pages with no server), fall back to localStorage. Add a
'My Discography' view that lists past runs as albums (date, WPM, genre),
newest first, with a play button that replays the keystrokes as sound
using the original timing (reuse the sound function from index.html).
```

# 8. Run and deploy

## Run the full app (demo laptop)

```
cd backend
mvn package          # or: mvn compile exec:java
java -jar target/typescore.jar
# open http://localhost:7070
```

The exact commands depend on the pom.xml the AI generates — ask it to include them.

## Public link (GitHub Pages, localStorage only)

1.  Push everything to the main branch.

2.  Repo → Settings → Pages → Source: Deploy from branch → Branch: main, folder: /docs → Save.

3.  Wait ~1 minute. Your link: https://anny282.github.io/typescore

# 9. Demo tips

- Demo from localhost:7070 on the laptop running the Java server, and do a few practice runs beforehand so the Discography already has "albums".

- Present with a straight face: "We built a tool to improve typing productivity."

- Let a judge type — the sound does the rest.

- Check the volume in the room before you start.

- End on the climax: the results screen or the playback of their "composition".

# 10. README to paste into the repo

```
# 🎹 TypeScore™
The world's most advanced typing assessment.
Measures your speed, accuracy, and — most importantly — your musicality.

Built in 2 hours for the Useless Stream of [Hackathon Name].

**Try it:** https://anny282.github.io/typescore
```
