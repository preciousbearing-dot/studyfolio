package app.studyfolio.notebook;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The phone's own clipboard, for Copy, Cut and Paste on the notebook page (spec TYPE-10, TYPE-11, EDGE-17): what is copied
 * can be pasted in another app, and text copied in another app can be pasted into a note. Plain text only, both ways; the
 * page cleans what it reads (nothing from the clipboard becomes markup). JS name: StudyFolioClipboard.
 */
@CapacitorPlugin(name = "StudyFolioClipboard")
public class StudyFolioClipboardPlugin extends Plugin {
    private static final int MAX_CHARS = 200 * 1024;

    private ClipboardManager manager() {
        return (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
    }

    @PluginMethod
    public void write(PluginCall call) {
        String text = call.getString("text");
        if (text == null || text.length() > MAX_CHARS) { call.reject("Nothing to copy"); return; }
        ClipboardManager cm = manager();
        if (cm == null) { call.reject("No clipboard"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                cm.setPrimaryClip(ClipData.newPlainText("StudyFolio", text));
                call.resolve();
            } catch (Exception e) {
                call.reject("The clipboard refused it: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void read(PluginCall call) {
        ClipboardManager cm = manager();
        if (cm == null) { call.reject("No clipboard"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                String text = "";
                ClipData clip = cm.getPrimaryClip();
                if (clip != null && clip.getItemCount() > 0) {
                    CharSequence t = clip.getItemAt(0).coerceToText(getContext());
                    if (t != null) text = t.toString();
                }
                if (text.length() > MAX_CHARS) text = text.substring(0, MAX_CHARS);
                JSObject r = new JSObject();
                r.put("text", text);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("The clipboard could not be read: " + e.getMessage());
            }
        });
    }
}
