# TypeScore™

A very serious typing assessment that measures speed, accuracy, and musicality. Every keystroke contributes to your performance; completed assessments become recordings in your discography.

## Run the full app

Requires Java 17 or newer and Maven 3. From the repository root:

```sh
cd backend
mvn package
java -jar target/typescore.jar
```

Open <http://localhost:7070>. Recordings are saved in `backend/runs.json`. Run the commands from `backend` so the server can find `../docs` and its data file.

## Static version

Serve the `docs/` directory with any static web server, or configure GitHub Pages to deploy from the `docs/` folder on your chosen branch. The static version saves recordings in browser localStorage. If the local API is unavailable, the app also falls back to localStorage; locally saved recordings remain visible alongside server recordings in that browser.

Choose a duration and start typing to begin. Correct the passage with Backspace, press Escape to restart, and play a recording from My discography. Sound requires browser audio to be enabled.
