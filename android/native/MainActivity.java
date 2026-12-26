package app.studyfolio.notebook;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/** Full screen like a real page. A swipe from the screen edge shows the system bars for a moment. */
public class MainActivity extends BridgeActivity {
    private int imeBottom = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StudyFolioUpdatePlugin.class);
        registerPlugin(StudyFolioFilesPlugin.class);
        registerPlugin(StudyFolioClipboardPlugin.class);
        registerPlugin(StudyFolioScreenPlugin.class);
        registerPlugin(StudyFolioAIPlugin.class);
        registerPlugin(StudyFolioVoicePlugin.class);
        registerPlugin(StudyFolioTopicsPlugin.class);
        registerPlugin(StudyFolioWorkPlugin.class);
        registerPlugin(StudyFolioPapersPlugin.class);
        super.onCreate(savedInstanceState);
        smallPrint();
        edgeToEdge();
        hideBars();
    }

    /** Android draws no letter in a web view smaller than 8 px unless told otherwise. The small print on a notebook's cover is
     *  smaller than that on a shelf: swollen to 8 px it ran out of its label (seen on his phone in 0.32.0). */
    private void smallPrint() {
        WebView wv = getBridge().getWebView();
        if (wv == null) return;
        wv.getSettings().setMinimumFontSize(1);
        wv.getSettings().setMinimumLogicalFontSize(1);
    }

    /** Draw under the camera cut-out and behind the bars (no black band); keep the page clear of the on-screen keyboard. */
    private void edgeToEdge() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        // adjustResize: Android then hands us the keyboard's height as insets (with adjustNothing it sends none, and Gboard
        // covered the page, B-21). Drawn edge to edge, the window itself is not resized; the listener below makes the room.
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        View content = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            imeBottom = insets.isVisible(WindowInsetsCompat.Type.ime()) ? ime.bottom : 0;
            if (imeBottom == 0) v.setPadding(0, 0, 0, 0);
            // Once Android has laid the window out, make only the room the keyboard still needs: none where Android
            // resized the window itself (Android 14), all of it where it did not. Room made twice left a blank band.
            v.postDelayed(this::fitKeyboard, 60);
            v.postDelayed(this::fitKeyboard, 400);
            // The keyboard's height is now used up here. Hand the WebView an IME inset of zero, or it makes room
            // for the keyboard a second time and a dark gap opens over the page.
            return new WindowInsetsCompat.Builder(insets).setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE).build();
        });
    }

    private void fitKeyboard() {
        View content = findViewById(android.R.id.content);
        View root = getWindow().getDecorView();
        int[] c = new int[2], r = new int[2];
        content.getLocationOnScreen(c); root.getLocationOnScreen(r);
        int imeTop = r[1] + root.getHeight() - imeBottom;
        int need = imeBottom > 0 ? Math.max(0, c[1] + content.getHeight() - imeTop) : 0;
        if (need != content.getPaddingBottom()) content.setPadding(0, 0, 0, need);
        content.postDelayed(this::reportKeyboard, 80);
    }

    // Says how much of the page the keyboard still covers (0 when the room was made); the page lifts itself by that
    // much as a last resort (main.js sfKeyboard).
    private void reportKeyboard() {
        try {
            WebView wv = getBridge().getWebView();
            View root = getWindow().getDecorView();
            int[] w = new int[2], r = new int[2];
            wv.getLocationOnScreen(w); root.getLocationOnScreen(r);
            int imeTop = r[1] + root.getHeight() - imeBottom;
            int cover = imeBottom > 0 ? Math.max(0, w[1] + wv.getHeight() - imeTop) : 0;
            float d = getResources().getDisplayMetrics().density;
            wv.evaluateJavascript("window.SF_DBG={ime:" + imeBottom + ",web:" + wv.getHeight() + ",cover:" + cover + "};"
                + "window.sfKeyboard&&sfKeyboard(" + (cover / d) + ")", null);
        } catch (Exception ignored) { }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }
}
