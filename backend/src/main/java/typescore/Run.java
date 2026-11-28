package typescore;

import java.util.ArrayList;
import java.util.List;

public class Run {
    public long id;
    public String createdAt;
    public String prompt;
    public int wpm;
    public int accuracy;
    public int musicality;
    public String genre;
    public String title;
    public String instrument;
    public Song song;
    public List<Keystroke> keystrokes = new ArrayList<>();

    /** The background song that played during the run, so replays can play it too. */
    public static class Song {
        public String id;
        public String name;
        public double offset;
        public long length;
        /** Milliseconds after the first keystroke that the song started (it may still have been loading). */
        public long startAt;
    }

    public static class Keystroke {
        public String key;
        public long t;
        public boolean wrong;
    }
}
