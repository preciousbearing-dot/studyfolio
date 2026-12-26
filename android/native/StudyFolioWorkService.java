package app.studyfolio.notebook;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Keeps StudyFolio alive while something long is going on (an update, topics or a class being made), so that it goes on while he is in another app or
 * the screen is off. Android asks that such work shows itself: one quiet line among the notifications, with how far it is. It is there only while
 * there is work. The work itself is done elsewhere (StudyFolioUpdatePlugin, src/js/maker.js, src/js/topics.js).
 */
public class StudyFolioWorkService extends Service {
    static final String QUIET = "work", READY = "ready", DAILY = "daily";
    private static final int ID = 71;
    private static final long HOLD = 15 * 60 * 1000L;
    private static final Map<String, Item> items = new LinkedHashMap<>();
    private static StudyFolioWorkService here = null;
    private static boolean asked = false;
    private PowerManager.WakeLock lock;

    private static class Item {
        final String title, text;
        final int share;
        Item(String title, String text, int share) { this.title = title; this.text = text; this.share = share; }
    }

    private static void main(Runnable r) { new Handler(Looper.getMainLooper()).post(r); }

    /** Work is going on: share is 0 to 100, or -1 when nobody can say. */
    static void put(Context context, String id, String title, String text, int share) {
        Context c = context.getApplicationContext();
        main(() -> {
            items.put(id, new Item(title, text, share));
            if (here != null) { here.show(); return; }
            if (asked) return;
            // Android refuses to begin this from the background; then the work goes on only as long as the app is left alone.
            try { ContextCompat.startForegroundService(c, new Intent(c, StudyFolioWorkService.class)); asked = true; } catch (Throwable t) { asked = false; }
        });
    }

    static void drop(String id) {
        main(() -> {
            items.remove(id);
            if (here == null) return;
            if (items.isEmpty()) here.end(); else here.show();
        });
    }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel a = new NotificationChannel(QUIET, "While something is being fetched or made", NotificationManager.IMPORTANCE_LOW);
        a.setShowBadge(false);
        m.createNotificationChannel(a);
        m.createNotificationChannel(new NotificationChannel(READY, "Something is ready", NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel d = new NotificationChannel(DAILY, "Amani, once a day", NotificationManager.IMPORTANCE_DEFAULT);
        m.createNotificationChannel(d);
    }

    /** Opens the app at the place the message is about ("class:indices/divide", "update", ...). */
    static PendingIntent open(Context c, String go) {
        Intent i = new Intent(c, MainActivity.class).setAction("app.studyfolio.GO." + go).putExtra("go", go).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, go.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification make() {
        Item i = null;
        for (Item x : items.values()) i = x;
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, QUIET).setSmallIcon(R.drawable.ic_note).setOngoing(true).setOnlyAlertOnce(true).setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setContentIntent(open(this, items.containsKey("update") && items.size() == 1 ? "update" : "home"));
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        if (i == null) return b.setContentTitle("StudyFolio").build();
        b.setContentTitle(i.title).setContentText(items.size() > 1 ? i.text + " (and " + (items.size() - 1) + " more)" : i.text);
        return b.setProgress(100, Math.max(0, i.share), i.share < 0).build();
    }

    private void show() {
        try { getSystemService(NotificationManager.class).notify(ID, make()); } catch (Throwable ignored) { /* no leave to show it: the work goes on */ }
        if (lock != null) lock.acquire(HOLD);
    }

    private void end() {
        try { if (lock != null && lock.isHeld()) lock.release(); } catch (Throwable ignored) { }
        here = null;
        stopForeground(true);
        stopSelf();
    }

    @Override public void onCreate() {
        super.onCreate();
        channels(this);
        lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "studyfolio:work");
        lock.setReferenceCounted(false);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        asked = false;
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, make(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else startForeground(ID, make());
        } catch (Throwable t) { stopSelf(); return START_NOT_STICKY; }
        here = this;
        if (items.isEmpty()) end(); else show();
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() {
        if (here == this) here = null;
        asked = false;
        try { if (lock != null && lock.isHeld()) lock.release(); } catch (Throwable ignored) { }
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
