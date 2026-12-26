package app.studyfolio.notebook;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * Amani's one message a day. The page hands over what she could say on each of the coming days (src/js/work.js); at the hour he chose, the line of that day
 * is shown, also on the lock screen, unless the app was open in the two hours before. Nothing is fetched and nothing leaves the phone.
 */
public class StudyFolioReminder extends BroadcastReceiver {
    private static final String KEEP = "studyfolio-reminder";
    private static final long NEAR = 2 * 3600 * 1000L;

    static SharedPreferences keep(Context c) { return c.getSharedPreferences(KEEP, Context.MODE_PRIVATE); }

    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 72, new Intent(c, StudyFolioReminder.class).setAction("app.studyfolio.REMIND"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Sets the next one, or takes it away when they are switched off. Not to the minute: Android may bring it a little later, to spare the battery. */
    static void plan(Context c) {
        AlarmManager m = c.getSystemService(AlarmManager.class);
        SharedPreferences k = keep(c);
        if (!k.getBoolean("on", false)) { m.cancel(alarm(c)); return; }
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, k.getInt("hour", 17));
        t.set(Calendar.MINUTE, 0);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis() + 1000) t.add(Calendar.DAY_OF_MONTH, 1);
        m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), alarm(c));
    }

    /** Which line belongs to today: the days since they were written; after the last one they begin again. */
    static JSONObject today(Context c) {
        try {
            SharedPreferences k = keep(c);
            JSONArray l = new JSONArray(k.getString("lines", "[]"));
            if (l.length() == 0) return null;
            Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
            b.setTimeInMillis(k.getLong("made", 0));
            for (Calendar x : new Calendar[]{ a, b }) { x.set(Calendar.HOUR_OF_DAY, 12); x.set(Calendar.MINUTE, 0); x.set(Calendar.SECOND, 0); x.set(Calendar.MILLISECOND, 0); }
            long days = Math.max(0, Math.round((a.getTimeInMillis() - b.getTimeInMillis()) / 86400000.0));
            return l.getJSONObject((int) (days % l.length()));
        } catch (Throwable t) { return null; }
    }

    static boolean show(Context c, String channel, int id, String title, String text, String go) {
        try {
            StudyFolioWorkService.channels(c);
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, channel).setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setAutoCancel(true).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(StudyFolioWorkService.open(c, go));
            NotificationManager m = c.getSystemService(NotificationManager.class);
            if (!m.areNotificationsEnabled()) return false;
            m.notify(id, b.build());
            return true;
        } catch (Throwable t) { return false; }
    }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction() == null ? "" : i.getAction();
        if (a.equals("app.studyfolio.REMIND")) {
            SharedPreferences k = keep(c);
            JSONObject o = today(c);
            if (k.getBoolean("on", false) && o != null && System.currentTimeMillis() - k.getLong("seen", 0) > NEAR) show(c, StudyFolioWorkService.DAILY, 73, o.optString("title", "Amani"), o.optString("text", ""), o.optString("go", "home"));
        }
        plan(c);   // after a message, a restart of the phone, or an update of the app
    }
}
