package app.studyfolio.notebook;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Work that goes on in the background, messages, and the return of the internet (src/js/work.js). Every text comes from the page and is only ever text.
 * Events: "net" when the phone is online again, "go" when a message was touched.
 */
@CapacitorPlugin(name = "StudyFolioWork", permissions = { @Permission(alias = "tell", strings = { "android.permission.POST_NOTIFICATIONS" }) })
public class StudyFolioWorkPlugin extends Plugin {
    private ConnectivityManager.NetworkCallback net;
    private String go = "";
    /** Is the app in front of him now? */
    static volatile boolean front = false;

    @Override public void load() {
        StudyFolioWorkService.channels(getContext());
        seen();
        take(getActivity().getIntent());
        try {
            ConnectivityManager m = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            net = new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network n) { notifyListeners("net", new JSObject().put("on", true)); }
            };
            m.registerDefaultNetworkCallback(net);
        } catch (Throwable t) { net = null; }
    }

    private void seen() { StudyFolioReminder.keep(getContext()).edit().putLong("seen", System.currentTimeMillis()).apply(); }

    private void take(Intent i) {
        String g = i == null ? null : i.getStringExtra("go");
        if (g == null) return;
        i.removeExtra("go");
        go = g;
        notifyListeners("go", new JSObject().put("go", g));
    }

    @Override protected void handleOnNewIntent(Intent i) { super.handleOnNewIntent(i); take(i); }
    @Override protected void handleOnResume() { super.handleOnResume(); front = true; seen(); }
    @Override protected void handleOnPause() { super.handleOnPause(); front = false; seen(); }

    @Override protected void handleOnDestroy() {
        // the page is gone, and with it what it was doing; an update goes on by itself
        StudyFolioWorkService.drop("class");
        StudyFolioWorkService.drop("topics");
        try { if (net != null) ((ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE)).unregisterNetworkCallback(net); } catch (Throwable ignored) { }
        super.handleOnDestroy();
    }

    /** What was touched to open the app, once. */
    @PluginMethod public void went(PluginCall call) { call.resolve(new JSObject().put("go", go)); go = ""; }

    @PluginMethod public void work(PluginCall call) {
        String id = call.getString("id", "");
        if (!id.equals("class") && !id.equals("topics")) { call.reject("No such work"); return; }
        if (Boolean.TRUE.equals(call.getBoolean("on", false))) StudyFolioWorkService.put(getContext(), id, call.getString("title", ""), call.getString("text", ""), call.getInt("share", -1));
        else StudyFolioWorkService.drop(id);
        call.resolve();
    }

    private boolean may() {
        try { return ((NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE)).areNotificationsEnabled(); } catch (Throwable t) { return false; }
    }
    private JSObject state() { return new JSObject().put("may", may()).put("ask", Build.VERSION.SDK_INT >= 33 && getPermissionState("tell") != PermissionState.GRANTED && getPermissionState("tell") != PermissionState.DENIED); }

    @PluginMethod public void may(PluginCall call) { call.resolve(state()); }

    @PluginMethod public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("tell") == PermissionState.GRANTED) { call.resolve(state()); return; }
        requestPermissionForAlias("tell", call, "answered");
    }
    @PermissionCallback private void answered(PluginCall call) { call.resolve(state()); }

    /** Android's own page for this app's messages, when they were refused before. */
    @PluginMethod public void settings(PluginCall call) {
        try {
            getContext().startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Throwable t) { call.reject("Could not open the settings screen."); }
    }

    @PluginMethod public void tell(PluginCall call) {
        call.resolve(new JSObject().put("shown", StudyFolioReminder.show(getContext(), StudyFolioWorkService.READY, 100 + Math.abs(call.getString("id", "").hashCode() % 1000), call.getString("title", "StudyFolio"), call.getString("text", ""), call.getString("go", "home"))));
    }

    /** The coming days, one line each; on: false takes them away. */
    @PluginMethod public void remind(PluginCall call) {
        JSArray l = call.getArray("lines", new JSArray());
        StudyFolioReminder.keep(getContext()).edit().putBoolean("on", Boolean.TRUE.equals(call.getBoolean("on", false))).putInt("hour", Math.max(0, Math.min(23, call.getInt("hour", 17))))
            .putString("lines", l.toString()).putLong("made", System.currentTimeMillis()).apply();
        StudyFolioReminder.plan(getContext());
        call.resolve();
    }

    /** For testing: the line of today, now. */
    @PluginMethod public void remindNow(PluginCall call) {
        org.json.JSONObject o = StudyFolioReminder.today(getContext());
        call.resolve(new JSObject().put("shown", o != null && StudyFolioReminder.show(getContext(), StudyFolioWorkService.DAILY, 73, o.optString("title", "Amani"), o.optString("text", ""), o.optString("go", "home"))));
    }
}
