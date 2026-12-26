package app.studyfolio.notebook;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.OpenableColumns;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * "Save to..." with Android's own save screen (the one browsers use for downloads). The person picks where the
 * file goes: Google Drive, Downloads, a memory card. The app then writes the file itself, so it knows the copy
 * was really written, unlike the share sheet, where the receiving app may fail quietly. JS name: StudyFolioFiles.
 */
@CapacitorPlugin(name = "StudyFolioFiles")
public class StudyFolioFilesPlugin extends Plugin {
    private static final int MAX_CHARS = 60 * 1024 * 1024;

    @PluginMethod
    public void saveAs(PluginCall call) {
        String name = call.getString("name", "StudyFolio.json");
        String text = call.getString("text");
        if (text == null || text.length() > MAX_CHARS) { call.reject("No file to save"); return; }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");
        i.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, i, "saved");
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Save canceled");
            return;
        }
        Uri uri = result.getData().getData();
        String text = call.getString("text");
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new Exception("No stream");
            out.write(text.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (Exception e) {
            call.reject("The file could not be written: " + e.getMessage());
            return;
        }
        JSObject r = new JSObject();
        r.put("saved", true);
        r.put("name", displayName(uri));
        call.resolve(r);
    }

    /** The page as it stands goes to Android's own print screen: Save as PDF, or a printer. Answers when that screen is closed (src/js/pdf.js). */
    @PluginMethod
    public void print(PluginCall call) {
        String name = call.getString("name", "StudyFolio");
        getActivity().runOnUiThread(() -> {
            try {
                PrintDocumentAdapter page = getBridge().getWebView().createPrintDocumentAdapter(name);
                PrintDocumentAdapter told = new PrintDocumentAdapter() {
                    @Override public void onStart() { page.onStart(); }
                    @Override public void onLayout(PrintAttributes was, PrintAttributes now, CancellationSignal stop, LayoutResultCallback back, Bundle extras) { page.onLayout(was, now, stop, back, extras); }
                    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor to, CancellationSignal stop, WriteResultCallback back) { page.onWrite(pages, to, stop, back); }
                    @Override public void onFinish() { page.onFinish(); call.resolve(); }
                };
                PrintManager m = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                m.print(name, told, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).setMinMargins(PrintAttributes.Margins.NO_MARGINS).build());
            } catch (Throwable t) {
                call.reject("Printing is not possible on this phone");
            }
        });
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) { }
        return "";
    }
}
