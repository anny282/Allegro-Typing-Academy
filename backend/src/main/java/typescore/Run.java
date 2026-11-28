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
    public List<Keystroke> keystrokes = new ArrayList<>();

    public static class Keystroke {
        public String key;
        public long t;
        public boolean wrong;
    }
}
