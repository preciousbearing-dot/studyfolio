package app.studyfolio.notebook;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * In-app updater: checks the latest release, downloads the APK and hands it to the Android installer.
 * The addresses are fixed here, so the web page cannot make the app download anything else.
 * Android itself refuses an update that is not signed with the same key. JS name: StudyFolioUpdate.
 */
@CapacitorPlugin(name = "StudyFolioUpdate")
public class StudyFolioUpdatePlugin extends Plugin {
    private static final String BASE = "https://github.com/preciousbearing-dot/studyfolio/releases/download/apk-latest/";
    /** One for the whole app, not for one screen of it: the download goes on when the screen is closed, and is found again when it is opened. */
    private static volatile Task task = null;
    private volatile long expectedBytes = 0, expectedCode = 0;
    private volatile String expectedVersion = "";

    private File dir() {
        File d = new File(getContext().getCacheDir(), "update");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private File apk() { return new File(dir(), "StudyFolio.apk"); }
    /** What has come so far, kept where Android does not tidy up; named after the build, so that a piece of another one is never gone on with. */
    private File part(long code) { return new File(getContext().getNoBackupFilesDir(), "update-" + code + ".part"); }
    private SharedPreferences notes() { return getContext().getSharedPreferences("studyfolio-update", Context.MODE_PRIVATE); }
    private void tidy(long keep) {
        File[] l = getContext().getNoBackupFilesDir().listFiles((d, n) -> n.startsWith("update-") && n.endsWith(".part") && !n.equals("update-" + keep + ".part"));
        if (l != null) for (File f : l) f.delete();
        File[] old = dir().listFiles((d, n) -> n.endsWith(".part"));   // of versions before 0.37.0
        if (old != null) for (File f : old) f.delete();
    }

    @SuppressWarnings("deprecation")
    private static long code(PackageInfo p) { return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode; }

    private long installedCode() throws Exception {
        return code(getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0));
    }

    /** True when the saved file is a complete StudyFolio APK newer than the one running. */
    private boolean ready() { return readyFor(expectedCode); }
    /** ... and at least the build that is wanted, so that one fetched days ago is not installed when there is a newer. */
    private boolean readyFor(long wanted) {
        try {
            if (!apk().exists()) return false;
            PackageInfo p = getContext().getPackageManager().getPackageArchiveInfo(apk().getPath(), 0);
            return p != null && getContext().getPackageName().equals(p.packageName) && code(p) > installedCode() && code(p) >= wanted;
        } catch (Throwable t) { return false; }
    }

    private boolean online() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities c = cm.getNetworkCapabilities(n);
            return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Throwable t) { return true; }
    }

    private boolean allowed() {
        try {
            return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
        } catch (Throwable t) { return true; }
    }

    /** Asks for the file from byte `from` on; `tag` is what the server called the file when the first piece came. */
    private HttpURLConnection open(String url, long from, String tag) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "StudyFolio-Updater");
        c.setRequestProperty("Accept-Encoding", "identity");
        if (from > 0) {
            c.setRequestProperty("Range", "bytes=" + from + "-");
            if (!tag.isEmpty()) c.setRequestProperty("If-Range", tag);
        }
        int code = c.getResponseCode();
        if (code >= 400 && code != 416) throw new Refused("The download server answered with error " + code + ".");
        return c;
    }
    private static class Refused extends Exception { Refused(String m) { super(m); } }

    @PluginMethod
    public void check(PluginCall call) {
        new Thread(() -> {
            try {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = open(BASE + "version.json", 0, "").getInputStream()) {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = in.read(buf)) > 0 && out.size() < 100000) out.write(buf, 0, n);
                }
                JSONObject j = new JSONObject(out.toString("UTF-8"));
                expectedBytes = j.optLong("bytes", 0);
                expectedCode = j.getLong("code");
                expectedVersion = j.getString("version");
                if (task == null || !task.active()) tidy(expectedCode);
                JSObject o = new JSObject();
                o.put("available", j.getLong("code") > installedCode());
                o.put("version", j.getString("version"));
                o.put("code", j.getLong("code"));
                o.put("bytes", expectedBytes);
                JSONArray notes = j.optJSONArray("notes");
                if (notes == null && !j.optString("notes").isEmpty()) notes = new JSONArray().put(j.optString("notes"));   // one text, as up to 0.36.0
                o.put("notes", notes == null ? new JSONArray() : notes);
                JSONArray older = j.optJSONArray("older");
                o.put("older", older == null ? new JSONArray() : older);
                o.put("installed", installedCode());
                call.resolve(o);
            } catch (Throwable t) { call.reject("Could not reach the update server."); }
        }, "studyfolio-check").start();
    }

    private JSObject idle() {
        JSObject o = new JSObject();
        o.put("state", ready() ? "ready" : "idle");
        // how much of it is here already, and whether it was being fetched when the app was closed
        long kept = expectedCode > 0 ? part(expectedCode).length() : 0;
        o.put("kept", kept);
        o.put("total", expectedBytes);
        o.put("wanted", expectedCode > 0 && notes().getLong("want", 0) == expectedCode);
        o.put("allowed", allowed());
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        Task t = task;
        call.resolve(t == null || t.state.equals("idle") ? idle() : t.status());
    }

    @PluginMethod
    public void download(PluginCall call) {
        synchronized (this) {
            Task t = task;
            if (t == null || !t.active()) {
                task = new Task(getContext().getApplicationContext(), expectedCode, expectedBytes, expectedVersion);
                notes().edit().putLong("want", expectedCode).apply();
                new Thread(task, "studyfolio-update").start();
            }
        }
        call.resolve(task.status());
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Task t = task;
        // what has come stays: "Go on" takes it up from there
        if (t != null) { t.cancelReq = true; HttpURLConnection c = t.now; if (c != null) new Thread(c::disconnect).start(); }
        task = null;
        notes().edit().remove("want").apply();
        call.resolve(idle());
    }

    /** Opens the Android screen where the person allows StudyFolio to install updates. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Throwable t) { call.reject("Could not open the settings screen."); }
    }

    @PluginMethod
    public void install(PluginCall call) {
        try {
            if (!ready()) { apk().delete(); task = null; call.reject("The update file is missing or damaged. Download it again."); return; }
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".update", apk());
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Throwable t) { call.reject("Android could not open the installer."); }
    }

    /** Removes an old update file once its version is already running. */
    @PluginMethod
    public void cleanup(PluginCall call) {
        if (task == null || !task.active()) {
            if (!ready()) apk().delete();
            if (Boolean.TRUE.equals(call.getBoolean("all", false))) { tidy(-1); notes().edit().clear().apply(); }
        }
        call.resolve();
    }

    private class Task implements Runnable {
        final Context app;
        final long code;
        final String version;
        volatile boolean cancelReq = false;
        volatile HttpURLConnection now = null;
        volatile String state = "running";   // running | waiting | error | ready | idle
        volatile String error = "";
        volatile long done = 0, total;
        volatile double speed = 0;
        private long told = 0;

        Task(Context app, long code, long expected, String version) { this.app = app; this.code = code; this.version = version; total = expected; }

        boolean active() { return !cancelReq && (state.equals("running") || state.equals("waiting")); }

        JSObject status() {
            JSObject o = new JSObject();
            o.put("state", state);
            o.put("done", done);
            o.put("total", total);
            o.put("speed", speed);
            o.put("error", error);
            o.put("allowed", allowed());
            return o;
        }

        private void show(boolean at) {
            long t = System.currentTimeMillis();
            if (!at && t - told < 1000) return;
            told = t;
            StudyFolioWorkService.put(app, "update", "Downloading StudyFolio " + version, state.equals("waiting") ? "Waiting for internet. It goes on from where it is." : mb(done) + (total > 0 ? " of " + mb(total) : ""), total > 0 ? (int) (done * 100 / total) : -1);
        }
        private String mb(long n) { return String.format(java.util.Locale.ROOT, "%.1f MB", n / 1048576.0); }

        /** Goes on from the last byte that came, however often the internet breaks off and also after the app was closed. It gives up only when the server refuses it several times or the phone is full. */
        @Override public void run() {
            File mine = part(code);
            int bad = 0, no = 0;
            while (!cancelReq) {
                try {
                    if (readyFor(code)) { finish(); return; }
                    if (!online()) { state = "waiting"; speed = 0; done = mine.length(); show(false); Thread.sleep(1500); continue; }
                    state = "running";
                    long have = mine.length();
                    done = have;
                    show(true);
                    if (total <= 0 || have < total) {
                        HttpURLConnection c = now = open(BASE + "StudyFolio.apk", have, notes().getLong("tagOf", 0) == code ? notes().getString("tag", "") : "");
                        int answer = c.getResponseCode();
                        if (answer == 416) { mine.delete(); throw new Exception("The file on the server changed."); }
                        boolean on = answer == 206 && have > 0;
                        long len = c.getContentLengthLong();
                        if (len > 0) total = (on ? have : 0) + len;
                        if (!on) { have = 0; done = 0; }
                        String tag = c.getHeaderField("ETag");
                        notes().edit().putLong("tagOf", code).putString("tag", tag == null || tag.startsWith("W/") ? "" : tag).apply();
                        long t0 = System.currentTimeMillis(), from = done;
                        error = "";
                        try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(mine, on)) {
                            byte[] buf = new byte[32768];
                            int n;
                            while (!cancelReq && (n = in.read(buf)) > 0) {
                                out.write(buf, 0, n);
                                done += n;
                                long dt = System.currentTimeMillis() - t0;
                                if (dt > 500) speed = (done - from) * 1000.0 / dt;
                                if (dt > 5000) { t0 = System.currentTimeMillis(); from = done; }
                                if (done - have > 262144) bad = 0;   // it is getting through
                                show(false);
                            }
                        } finally { now = null; c.disconnect(); }
                        if (cancelReq) break;
                        if (total > 0 && done < total) throw new Exception("The internet broke off.");
                    }
                    apk().delete();
                    if (!mine.renameTo(apk())) copy(mine, apk());
                    if (!readyFor(code)) {   // not gone on with by itself: it would cost him the whole file again
                        apk().delete(); error = "The downloaded file could not be used. Try again in a while."; state = "error"; notes().edit().remove("want").apply(); StudyFolioWorkService.drop("update"); return;
                    }
                    finish();
                    return;
                } catch (Throwable e) {
                    if (cancelReq) break;
                    speed = 0;
                    error = e instanceof Refused || "The file on the server changed.".equals(e.getMessage()) || "The internet broke off.".equals(e.getMessage()) ? e.getMessage() : "The internet broke off.";
                    boolean full = getContext().getNoBackupFilesDir().getUsableSpace() < 2_000_000;
                    if (full) error = "There is no room left on the phone. Make some room, then go on.";
                    if (e instanceof Refused) no++; else bad++;
                    if (full || no >= 6 || bad >= 40) { state = "error"; StudyFolioWorkService.drop("update"); return; }
                    state = "waiting";
                    show(true);
                    try { Thread.sleep(Math.min(30000, 1500L * (bad + no * 3 + 1))); } catch (InterruptedException ie) { break; }
                }
            }
            state = "idle";
            if (task == this || task == null) StudyFolioWorkService.drop("update");
        }

        private void finish() {
            done = Math.max(done, total);
            state = "ready";
            notes().edit().remove("want").apply();
            StudyFolioWorkService.drop("update");
            // he is told where he is: in the app the page shows it, anywhere else a message does
            if (!StudyFolioWorkPlugin.front) StudyFolioReminder.show(app, StudyFolioWorkService.READY, 74, "StudyFolio " + version + " is ready", "Touch to install it. Your notebooks stay as they are.", "update");
        }

        private void copy(File a, File b) throws Exception {
            try (InputStream in = new java.io.FileInputStream(a); FileOutputStream out = new FileOutputStream(b)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            a.delete();
        }
    }
}
