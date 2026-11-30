package app.studyfolio.notebook;

import android.content.Context;
import android.content.Intent;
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
    private volatile Task task = null;
    private volatile long expectedBytes = 0;

    private File dir() {
        File d = new File(getContext().getCacheDir(), "update");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private File apk() { return new File(dir(), "StudyFolio.apk"); }
    private File part() { return new File(dir(), "StudyFolio.apk.part"); }

    @SuppressWarnings("deprecation")
    private static long code(PackageInfo p) { return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode; }

    private long installedCode() throws Exception {
        return code(getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0));
    }

    /** True when the saved file is a complete StudyFolio APK newer than the one running. */
    private boolean ready() {
        try {
            if (!apk().exists()) return false;
            PackageInfo p = getContext().getPackageManager().getPackageArchiveInfo(apk().getPath(), 0);
            return p != null && getContext().getPackageName().equals(p.packageName) && code(p) > installedCode();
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

    private HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "StudyFolio-Updater");
        if (c.getResponseCode() >= 400) throw new Exception("The download server answered with error " + c.getResponseCode() + ".");
        return c;
    }

    @PluginMethod
    public void check(PluginCall call) {
        new Thread(() -> {
            try {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = open(BASE + "version.json").getInputStream()) {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = in.read(buf)) > 0 && out.size() < 100000) out.write(buf, 0, n);
                }
                JSONObject j = new JSONObject(out.toString("UTF-8"));
                expectedBytes = j.optLong("bytes", 0);
                JSObject o = new JSObject();
                o.put("available", j.getLong("code") > installedCode());
                o.put("version", j.getString("version"));
                o.put("code", j.getLong("code"));
                o.put("bytes", expectedBytes);
                JSONArray notes = j.optJSONArray("notes");
                o.put("notes", notes == null ? new JSONArray() : notes);
                call.resolve(o);
            } catch (Throwable t) { call.reject("Could not reach the update server."); }
        }, "studyfolio-check").start();
    }

    private JSObject idle() {
        JSObject o = new JSObject();
        o.put("state", ready() ? "ready" : "idle");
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
                task = new Task(expectedBytes);
                new Thread(task, "studyfolio-update").start();
            }
        }
        call.resolve(task.status());
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Task t = task;
        if (t != null) t.cancelReq = true;
        task = null;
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
            part().delete();
        }
        call.resolve();
    }

    private class Task implements Runnable {
        volatile boolean cancelReq = false;
        volatile String state = "running";   // running | waiting | error | ready | idle
        volatile String error = "";
        volatile long done = 0, total;
        volatile double speed = 0;

        Task(long expected) { total = expected; }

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

        @Override public void run() {
            // Each task writes its own file, so a cancelled task can never disturb the next one.
            File mine = new File(dir(), "StudyFolio-" + System.nanoTime() + ".part");
            apk().delete();
            for (int attempt = 0; attempt < 4 && !cancelReq; attempt++) {
                try {
                    while (!online() && !cancelReq) { state = "waiting"; Thread.sleep(1500); }
                    if (cancelReq) break;
                    state = "running"; error = ""; done = 0; speed = 0;
                    HttpURLConnection c = open(BASE + "StudyFolio.apk");
                    long len = c.getContentLengthLong();
                    if (len > 0) total = len;
                    long t0 = System.currentTimeMillis();
                    try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(mine)) {
                        byte[] buf = new byte[32768];
                        int n;
                        while (!cancelReq && (n = in.read(buf)) > 0) {
                            out.write(buf, 0, n);
                            done += n;
                            long dt = System.currentTimeMillis() - t0;
                            if (dt > 500) speed = done * 1000.0 / dt;
                        }
                    }
                    if (cancelReq) break;
                    if (total > 0 && done < total) throw new Exception("The download stopped early.");
                    if (!mine.renameTo(apk())) throw new Exception("Could not save the update file.");
                    if (!ready()) throw new Exception("The downloaded file is not a valid update.");
                    state = "ready";
                    return;
                } catch (Throwable e) {
                    error = e.getMessage() == null ? "The download failed." : e.getMessage();
                    mine.delete();
                    if (attempt == 3) { state = "error"; return; }
                    try { Thread.sleep(2000 * (attempt + 1)); } catch (InterruptedException ie) { break; }
                }
            }
            mine.delete();
            state = "idle";
        }
    }
}
