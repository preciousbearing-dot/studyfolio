package app.studyfolio.notebook;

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
 * Fetches the lessons of School (src/js/topics.js). The address is fixed here and only a file's plain name comes from the page, so the page cannot
 * make the app fetch anything else. Nothing about the person is sent. What comes is text; the page checks it before any of it is used.
 */
@CapacitorPlugin(name = "StudyFolioTopics")
public class StudyFolioTopicsPlugin extends Plugin {
    private static final String BASE = "https://raw.githubusercontent.com/preciousbearing-dot/studyfolio/main/topics/";
    private static final int LONGEST = 4_000_000;
    private final ExecutorService work = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void get(PluginCall call) {
        String name = call.getString("name", "");
        if (!name.matches("index\\.json|[a-z-]{1,40}\\.[0-9]{1,5}\\.json")) { call.reject("No such file"); return; }
        work.execute(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(BASE + name).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setUseCaches(false);
                c.setRequestProperty("User-Agent", "StudyFolio");
                if (c.getResponseCode() != 200) throw new Exception("The server answered " + c.getResponseCode());
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        if (out.size() > LONGEST) throw new Exception("Too long");
                    }
                }
                call.resolve(new JSObject().put("text", out.toString("UTF-8")));
            } catch (Throwable t) {
                call.reject("Could not fetch it");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }
}
