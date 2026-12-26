package app.studyfolio.notebook;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.Reader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The AI services (Conduit, src/js/ai.js). This side holds the keys and makes the calls, so the page never holds a key once
 * it is typed: it names a service and a path, and the key is put on here. A key goes to its own service only (HOSTS), never
 * into a saved copy, a phone backup (the file is in the no-backup folder) or a log. The file is encrypted with a key that
 * Android's own key store keeps and never gives out.
 */
@CapacitorPlugin(name = "StudyFolioAI")
public class StudyFolioAIPlugin extends Plugin {
    /** Every place a request may go. Nothing the page says can add to it. */
    private static final Map<String, String> HOSTS = new LinkedHashMap<>();
    static {
        HOSTS.put("gemini", "https://generativelanguage.googleapis.com/v1beta/openai");
        HOSTS.put("groq", "https://api.groq.com/openai/v1");
        HOSTS.put("openrouter", "https://openrouter.ai/api/v1");
        HOSTS.put("nvidia", "https://integrate.api.nvidia.com/v1");
        HOSTS.put("cohere", "https://api.cohere.ai/compatibility/v1");
        HOSTS.put("zai", "https://api.z.ai/api/paas/v4");
        HOSTS.put("tavily", "https://api.tavily.com");
    }
    /** Amani's voice is a second door of Google's: another address, his Gemini key, and the key in a header of its own. */
    private static final String VOICE = "voice", VOICE_KEY = "gemini", VOICE_HOST = "https://generativelanguage.googleapis.com/v1beta";
    private static final String ALIAS = "studyfolio-ai-keys";
    private static final int LONGEST_ANSWER = 48 * 1024 * 1024;   // eight minutes of speech

    private final ExecutorService work = Executors.newCachedThreadPool();
    private final Map<String, HttpURLConnection> open = new ConcurrentHashMap<>();
    /** Calls that are under way, and those of them that were stopped (a call can be stopped before its connection is open). */
    private final Map<String, Boolean> live = new ConcurrentHashMap<>();
    private final Map<String, Boolean> stopped = new ConcurrentHashMap<>();

    // ---- the keys

    private File file() {
        return new File(getContext().getNoBackupFilesDir(), "ai-keys");
    }

    private SecretKey master() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        maker.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return maker.generateKey();
    }

    private synchronized JSONObject read() throws Exception {
        File f = file();
        if (!f.exists()) return new JSONObject();
        byte[] all = new byte[(int) f.length()];
        try (InputStream in = new FileInputStream(f)) {
            int at = 0, n;
            while (at < all.length && (n = in.read(all, at, all.length - at)) > 0) at += n;
        }
        byte[] raw = Base64.decode(new String(all, StandardCharsets.US_ASCII), Base64.NO_WRAP);
        int iv = raw[0];
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, master(), new GCMParameterSpec(128, raw, 1, iv));
        return new JSONObject(new String(c.doFinal(raw, 1 + iv, raw.length - 1 - iv), StandardCharsets.UTF_8));
    }

    private synchronized void write(JSONObject keys) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, master());
        byte[] iv = c.getIV();
        byte[] body = c.doFinal(keys.toString().getBytes(StandardCharsets.UTF_8));
        byte[] raw = new byte[1 + iv.length + body.length];
        raw[0] = (byte) iv.length;
        System.arraycopy(iv, 0, raw, 1, iv.length);
        System.arraycopy(body, 0, raw, 1 + iv.length, body.length);
        File part = new File(getContext().getNoBackupFilesDir(), "ai-keys.part");
        try (OutputStream out = new FileOutputStream(part)) {
            out.write(Base64.encode(raw, Base64.NO_WRAP));
        }
        if (!part.renameTo(file())) throw new Exception("not saved");
    }

    /** Which services have a key, with its last four characters so that he can tell two keys apart. */
    private JSObject list() {
        JSArray out = new JSArray();
        boolean lost = false;
        try {
            JSONObject keys = read();
            for (Iterator<String> it = keys.keys(); it.hasNext(); ) {
                String id = it.next(), key = keys.getString(id);
                if (HOSTS.containsKey(id)) out.put(new JSObject().put("id", id).put("end", key.length() > 12 ? key.substring(key.length() - 4) : ""));
            }
        } catch (Exception e) {
            // The phone's key store was reset (a new screen lock can do it on some phones): the keys must be typed again.
            lost = true;
        }
        return new JSObject().put("keys", out).put("lost", lost);
    }

    @PluginMethod
    public void keys(PluginCall call) {
        work.execute(() -> call.resolve(list()));
    }

    @PluginMethod
    public void setKey(PluginCall call) {
        String id = call.getString("id", ""), key = call.getString("key", "").trim();
        if (!HOSTS.containsKey(id)) { call.reject("Unknown service"); return; }
        if (!key.matches("[\\x21-\\x7e]{8,400}")) { call.reject("That does not look like a key"); return; }
        work.execute(() -> {
            try {
                JSONObject keys;
                try { keys = read(); } catch (Exception lost) { keys = new JSONObject(); }
                keys.put(id, key);
                write(keys);
                call.resolve(list());
            } catch (Exception e) {
                call.reject("The key could not be saved on this phone");
            }
        });
    }

    @PluginMethod
    public void removeKey(PluginCall call) {
        String id = call.getString("id", "");
        work.execute(() -> {
            try {
                JSONObject keys;
                try { keys = read(); } catch (Exception lost) { keys = new JSONObject(); }
                keys.remove(id);
                write(keys);
                call.resolve(list());
            } catch (Exception e) {
                call.reject("The key could not be removed");
            }
        });
    }

    // ---- the calls

    private void tell(String call, String type, JSObject more) {
        notifyListeners("ai", more.put("call", call).put("type", type));
    }

    /** Starts a request; what comes back is told in "ai" events: head, then chunks as they arrive, then end or error. */
    @PluginMethod
    public void ask(PluginCall call) {
        String at = call.getString("call", ""), id = call.getString("id", ""), path = call.getString("path", "");
        String body = call.getString("body");
        String host = id.equals(VOICE) ? VOICE_HOST : HOSTS.get(id);
        // A recording to be listened to: its bytes, and the fields that go with it.
        String sound = call.getString("sound"), mime = call.getString("mime", "audio/wav");
        JSObject fields = call.getObject("fields");
        if (sound != null && (!mime.matches("audio/[a-z0-9]{2,12}") || fields == null)) { call.reject("Not a request this app makes"); return; }
        if (at.isEmpty() || host == null || !path.matches("/[a-z/]{1,60}")) { call.reject("Not a request this app makes"); return; }
        live.put(at, true);
        call.resolve();
        work.execute(() -> run(at, id, host + path, body, sound, mime, fields));
    }

    private void run(String at, String id, String url, String body, String sound, String mime, JSONObject fields) {
        HttpURLConnection c = null;
        try {
            String key = read().optString(id.equals(VOICE) ? VOICE_KEY : id, "");
            if (key.isEmpty()) { tell(at, "error", new JSObject().put("message", "There is no key for this service")); return; }
            c = (HttpURLConnection) new URL(url).openConnection();
            open.put(at, c);
            if (stopped.containsKey(at)) return;
            c.setInstanceFollowRedirects(false);   // a key must not follow a redirect to somewhere else
            c.setConnectTimeout(10000);
            c.setReadTimeout(id.equals(VOICE) || sound != null ? 180000 : 60000);   // speech is long in coming
            c.setUseCaches(false);
            if (id.equals(VOICE)) c.setRequestProperty("x-goog-api-key", key);
            else c.setRequestProperty("Authorization", "Bearer " + key);
            c.setRequestProperty("Accept", "application/json, text/event-stream");
            c.setRequestProperty("Accept-Encoding", "identity");   // packed, a streamed answer would arrive in lumps
            if (sound != null) {
                String edge = "studyfolio" + Long.toHexString(System.nanoTime());
                java.io.ByteArrayOutputStream form = new java.io.ByteArrayOutputStream();
                for (Iterator<String> it = fields.keys(); it.hasNext(); ) {
                    String name = it.next();
                    if (!name.matches("[a-z_\\[\\]]{1,40}")) continue;
                    form.write(("--" + edge + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + fields.optString(name) + "\r\n").getBytes(StandardCharsets.UTF_8));
                }
                form.write(("--" + edge + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"class." + mime.substring(6) + "\"\r\nContent-Type: " + mime + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                form.write(Base64.decode(sound, Base64.DEFAULT));
                form.write(("\r\n--" + edge + "--\r\n").getBytes(StandardCharsets.UTF_8));
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(form.size());
                c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + edge);
                try (OutputStream out = c.getOutputStream()) { form.writeTo(out); }
            } else if (body != null) {
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(bytes.length);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream out = c.getOutputStream()) { out.write(bytes); }
            }
            int status = c.getResponseCode();
            JSObject headers = new JSObject();
            for (Map.Entry<String, java.util.List<String>> h : c.getHeaderFields().entrySet()) {
                String name = h.getKey() == null ? "" : h.getKey().toLowerCase(java.util.Locale.ROOT);
                if (name.equals("content-type") || name.equals("retry-after") || name.startsWith("x-ratelimit-")) headers.put(name, h.getValue().get(0));
            }
            tell(at, "head", new JSObject().put("status", status).put("headers", headers));
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) {
                // Read as text, so that a letter of several bytes is never cut in two.
                try (Reader r = new InputStreamReader(in, StandardCharsets.UTF_8)) {
                    char[] buf = new char[id.equals(VOICE) ? 65536 : 8192];
                    int n, total = 0;
                    while ((n = r.read(buf)) > 0) {
                        if (stopped.containsKey(at)) return;
                        if ((total += n) > LONGEST_ANSWER) throw new Exception("too long");
                        tell(at, "chunk", new JSObject().put("text", new String(buf, 0, n)));
                    }
                }
            }
            tell(at, "end", new JSObject());
        } catch (Exception e) {
            // The kind of trouble only: never the address, the key or what was sent.
            if (!stopped.containsKey(at)) tell(at, "error", new JSObject().put("message", e.getClass().getSimpleName()));
        } finally {
            open.remove(at);
            live.remove(at);
            stopped.remove(at);
            if (c != null) c.disconnect();
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        String at = call.getString("call", "");
        if (live.containsKey(at)) stopped.put(at, true);
        HttpURLConnection c = open.get(at);
        if (c != null) work.execute(c::disconnect);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        for (String at : open.keySet()) stopped.put(at, true);
        for (HttpURLConnection c : open.values()) work.execute(c::disconnect);
        work.shutdown();
        super.handleOnDestroy();
    }
}
