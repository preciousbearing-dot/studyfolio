package app.studyfolio.notebook;

import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Locale;
import java.util.Set;

/**
 * The phone's own voice, for the Classroom. It speaks one sentence at a time and tells the page when it has ended:
 * event "voice" { id, type: "end" | "stop" | "error" | "none" }, "none" when this phone has no English voice at all.
 * Only voices that work without the internet are chosen: nothing that is said leaves the phone.
 */
@CapacitorPlugin(name = "StudyFolioVoice")
public class StudyFolioVoicePlugin extends Plugin {
    private static final Locale[] ENGLISH = { new Locale("en", "NG"), Locale.UK, Locale.US };

    private TextToSpeech tts;
    /** 0 not asked for yet, 1 getting ready, 2 ready, 3 there is none. Only touched on the main thread. */
    private int state = 0;
    private String waitId, waitText;
    private float waitRate = 1f;

    @PluginMethod
    public void speak(PluginCall call) {
        String id = call.getString("id", ""), text = call.getString("text", "");
        float rate = Math.max(0.5f, Math.min(2f, call.getFloat("rate", 1f)));
        getActivity().runOnUiThread(() -> {
            if (state == 2) say(id, text, rate);
            else {
                waitId = id; waitText = text; waitRate = rate;
                if (state != 1) start();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            waitId = null;
            if (tts != null && state == 2) tts.stop();
            call.resolve();
        });
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    private void start() {
        state = 1;
        if (tts != null) tts.shutdown();
        tts = new TextToSpeech(getContext(), status -> getActivity().runOnUiThread(() -> ready(status)));
    }

    private void ready(int status) {
        state = status == TextToSpeech.SUCCESS && english() ? 2 : 3;
        if (state == 2) {
            tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { tell(id, "end"); }
                @Override public void onError(String id) { tell(id, "error"); }
                @Override public void onError(String id, int code) { tell(id, "error"); }
                @Override public void onStop(String id, boolean interrupted) { tell(id, "stop"); }
            });
        }
        String id = waitId;
        waitId = null;
        if (id == null) return;
        if (state == 2) say(id, waitText, waitRate);
        else tell(id, "none");
    }

    /** The first English this phone can speak, and of its voices the best one that needs no internet. */
    private boolean english() {
        for (Locale l : ENGLISH) {
            int got = tts.setLanguage(l);
            if (got == TextToSpeech.LANG_MISSING_DATA || got == TextToSpeech.LANG_NOT_SUPPORTED) continue;
            try {
                Voice best = null;
                Set<Voice> all = tts.getVoices();
                if (all != null) for (Voice v : all) {
                    if (v.isNetworkConnectionRequired() || v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    if (!v.getLocale().getLanguage().equals(l.getLanguage()) || !v.getLocale().getCountry().equals(l.getCountry())) continue;
                    if (best == null || v.getQuality() > best.getQuality() || (v.getQuality() == best.getQuality() && v.getName().compareTo(best.getName()) < 0)) best = v;
                }
                if (best != null) tts.setVoice(best);
            } catch (RuntimeException ignored) { /* some engines fail when asked for their list: the language's own voice is used */ }
            return true;
        }
        return false;
    }

    private void say(String id, String text, float rate) {
        tts.setSpeechRate(rate);
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) { state = 0; tell(id, "error"); }
    }

    private void tell(String id, String type) {
        JSObject e = new JSObject();
        e.put("id", id);
        e.put("type", type);
        notifyListeners("voice", e);
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
        state = 0;
    }
}
