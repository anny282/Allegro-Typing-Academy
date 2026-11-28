package typescore;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import com.google.gson.reflect.TypeToken;
import io.javalin.Javalin;
import io.javalin.http.staticfiles.Location;
import java.io.IOException;
import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class App {
    private static final Path FILE = Path.of("runs.json");
    private static final int MAX_TITLE = 80;
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Type RUN_LIST = new TypeToken<List<Run>>() {}.getType();
    private static final List<Run> runs = readRuns();

    private static List<Run> readRuns() {
        if (!Files.exists(FILE)) return new ArrayList<>();
        try {
            List<Run> loaded = GSON.fromJson(Files.readString(FILE), RUN_LIST);
            if (loaded == null) throw new IllegalStateException("runs.json does not contain a run list");
            return new ArrayList<>(loaded);
        } catch (IOException | JsonParseException e) {
            throw new IllegalStateException("Unable to read runs.json; refusing to overwrite it", e);
        }
    }

    private static synchronized Run save(Run run) throws IOException {
        run.id = runs.stream().mapToLong(r -> r.id).max().orElse(0) + 1;
        run.createdAt = Instant.now().toString();
        run.title = cleanTitle(run.title);
        List<Run> updated = new ArrayList<>(runs);
        updated.add(run);
        write(updated);
        runs.add(run);
        return run;
    }

    /** Renames a run; a blank title clears it so the genre is shown again. Returns null if not found. */
    private static synchronized Run rename(long id, String title) throws IOException {
        Run run = runs.stream().filter(r -> r.id == id).findFirst().orElse(null);
        if (run == null) return null;
        String previous = run.title;
        run.title = cleanTitle(title);
        try { write(runs); } catch (IOException e) { run.title = previous; throw e; }
        return run;
    }

    private static String cleanTitle(String title) {
        if (title == null) return null;
        String trimmed = title.strip().replaceAll("\\s+", " ");
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > MAX_TITLE ? trimmed.substring(0, MAX_TITLE) : trimmed;
    }

    private static void write(List<Run> list) throws IOException {
        Path temp = Files.createTempFile(FILE.toAbsolutePath().getParent(), "runs-", ".json.tmp");
        try {
            Files.writeString(temp, GSON.toJson(list), StandardCharsets.UTF_8);
            Files.move(temp, FILE.toAbsolutePath(), StandardCopyOption.REPLACE_EXISTING);
        } finally { Files.deleteIfExists(temp); }
    }

    private static synchronized List<Run> newestFirst() {
        List<Run> copy = new ArrayList<>(runs);
        copy.sort(Comparator.comparingLong((Run r) -> r.id).reversed());
        return copy;
    }

    public static void main(String[] args) {
        Javalin app = Javalin.create(config -> config.staticFiles.add(files -> {
            files.hostedPath = "/";
            files.directory = Path.of("../docs").toAbsolutePath().normalize().toString();
            files.location = Location.EXTERNAL;
        }));
        app.get("/runs", ctx -> ctx.contentType("application/json").result(GSON.toJson(newestFirst())));
        app.post("/runs", ctx -> {
            try {
                Run run = GSON.fromJson(ctx.body(), Run.class);
                if (run == null || run.prompt == null || run.genre == null || run.keystrokes == null) {
                    ctx.status(400).result("Invalid run"); return;
                }
                ctx.status(201).contentType("application/json").result(GSON.toJson(save(run)));
            } catch (JsonParseException e) { ctx.status(400).result("Invalid JSON"); }
        });
        app.patch("/runs/{id}", ctx -> {
            long id;
            try { id = Long.parseLong(ctx.pathParam("id")); }
            catch (NumberFormatException e) { ctx.status(400).result("Invalid id"); return; }
            try {
                Run body = GSON.fromJson(ctx.body(), Run.class);
                if (body == null) { ctx.status(400).result("Invalid rename"); return; }
                Run run = rename(id, body.title);
                if (run == null) { ctx.status(404).result("Run not found"); return; }
                ctx.contentType("application/json").result(GSON.toJson(run));
            } catch (JsonParseException e) { ctx.status(400).result("Invalid JSON"); }
        });
        app.start(7070);
    }
}
