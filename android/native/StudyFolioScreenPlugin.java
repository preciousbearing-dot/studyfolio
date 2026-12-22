package app.studyfolio.notebook;

import android.content.pm.ActivityInfo;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Turning the phone (spec EDGE-30). The app is upright (the manifest says portrait, EDGE-31); while a notebook is open the page
 * may turn with the phone, as the phone's own auto-rotate setting allows (USER, never the sensor against his setting).
 */
@CapacitorPlugin(name = "StudyFolioScreen")
public class StudyFolioScreenPlugin extends Plugin {
    @PluginMethod
    public void turnable(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_USER : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
            call.resolve();
        });
    }
}
