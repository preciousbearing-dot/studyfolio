package app.studyfolio.notebook;

import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Fetches the lessons of School (src/js/topics.js) and her recordings for the classes that come with the app (src/js/voices.js). The address is fixed here and only a file's plain name comes from the page, so the page cannot
 * make the app fetch anything else. Nothing about the person is sent. The page checks what comes against its own sum before any of it is used.
 */
@CapacitorPlugin(name = "StudyFolioTopics")
public class StudyFolioTopicsPlugin extends Plugin {
    private static final String BASE = "https://raw.githubusercontent.com/preciousbearing-dot/studyfolio/main/topics/";
    private static final String VOICE = BASE.replace("/topics/", "/src/voice/");
    private static final String CLASSES = BASE.replace("/topics/", "/classes/");
    private static final int LONGEST = 4_000_000;
    private final ExecutorService work = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void get(PluginCall call) {
        fetch(call, BASE, "index\\.json|[a-z-]{1,40}\\.[0-9]{1,5}\\.json", false);
    }

    /** One recording, as base64. */
    @PluginMethod
    public void voice(PluginCall call) {
        fetch(call, VOICE, "[a-z]{1,20}/[a-z]{1,20}\\.ogg", true);
    }

    /** One of the classes recorded for a topic (src/js/recorded.js), or their list: text, and her voice as base64. */
    @PluginMethod
    public void recorded(PluginCall call) {
        boolean sound = call.getString("name", "").endsWith(".ogg");
        fetch(call, CLASSES, sound ? "[a-z][a-z-]{0,39}/[a-z][a-z0-9]{0,19}\\.ogg" : "index\\.json|[a-z][a-z-]{0,39}/[a-z][a-z0-9]{0,19}\\.json", sound);
    }

    private void fetch(PluginCall call, String from, String names, boolean sound) {
        String name = call.getString("name", "");
        if (!name.matches(names)) { call.reject("No such file"); return; }
        work.execute(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(from + name).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setUseCaches(false);
                c.setRequestProperty("User-Agent", "StudyFolio");
                c.setRequestProperty("Accept-Encoding", "identity");   // so that how much is to come is known
                if (c.getResponseCode() != 200) throw new Exception("The server answered " + c.getResponseCode());
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[16384];
                    int n, told = 0;
                    long total = c.getContentLengthLong();
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        if (total > 0 && out.size() * 20L / total > told) {
                            told = (int) (out.size() * 20L / total);
                            notifyListeners("topic", new JSObject().put("name", name).put("share", out.size() / (double) total));
                        }
                        if (out.size() > LONGEST) throw new Exception("Too long");
                    }
                }
                call.resolve(sound ? new JSObject().put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)) : new JSObject().put("text", out.toString("UTF-8")));
            } catch (Throwable t) {
                call.reject("Could not fetch it");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }
}
