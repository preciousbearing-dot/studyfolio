package app.studyfolio.notebook;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.pdf.PdfRenderer;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The files he keeps in the Library (src/js/papers.js): PDFs and photos, copied into the app's own folder "papers", each under an id the page
 * gives. A page is drawn here with Android's own PDF reader and handed over as a picture, so the app needs no PDF library and no file is ever
 * opened by the page itself. One thing at a time, never on the main thread. JS name: StudyFolioPapers.
 */
@CapacitorPlugin(name = "StudyFolioPapers")
public class StudyFolioPapersPlugin extends Plugin {
    private static final long MOST = 100L * 1024 * 1024;
    private static final int WIDEST = 2400;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private String openId = null;
    private ParcelFileDescriptor openFile = null;
    private PdfRenderer openPdf = null;

    private File folder() { File d = new File(getContext().getFilesDir(), "papers"); d.mkdirs(); return d; }
    /** Only ids the app makes itself: no path can be reached with one. */
    private File at(String id) { return id != null && id.matches("[a-z0-9]{4,24}") ? new File(folder(), id) : null; }

    @PluginMethod
    public void pick(PluginCall call) {
        if (at(call.getString("id")) == null) { call.reject("bad"); return; }
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "image/*"});
        try { startActivityForResult(call, i, "picked"); } catch (Exception e) { call.reject("nopicker"); }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) { call.reject("canceled"); return; }
        Uri uri = result.getData().getData();
        work.execute(() -> {
            try (InputStream in = getContext().getContentResolver().openInputStream(uri)) { keep(call, in, displayName(uri)); }
            catch (Throwable t) { call.reject("unread"); }
        });
    }

    /** A photo the page has framed (base64 of a JPEG). */
    @PluginMethod
    public void put(PluginCall call) {
        String data = call.getString("data", "");
        work.execute(() -> {
            try (InputStream in = new java.io.ByteArrayInputStream(Base64.decode(data, Base64.DEFAULT))) { keep(call, in, call.getString("name", "Photo")); }
            catch (Throwable t) { call.reject("unread"); }
        });
    }

    private void keep(PluginCall call, InputStream in, String name) throws Exception {
        File to = at(call.getString("id")), part = to == null ? null : new File(folder(), to.getName() + ".part");
        if (to == null || in == null) { call.reject("bad"); return; }
        long n = 0;
        try {
            try (OutputStream out = new FileOutputStream(part)) {
                byte[] b = new byte[65536];
                for (int k; (k = in.read(b)) > 0; ) { n += k; if (n > MOST) { call.reject("big"); return; } out.write(b, 0, k); }
            }
            JSObject r = new JSObject();
            r.put("name", name); r.put("bytes", n);
            if (isPdf(part)) {
                try (ParcelFileDescriptor f = ParcelFileDescriptor.open(part, ParcelFileDescriptor.MODE_READ_ONLY); PdfRenderer p = new PdfRenderer(f)) {
                    if (p.getPageCount() < 1) { call.reject("unread"); return; }
                    r.put("kind", "pdf"); r.put("pages", p.getPageCount());
                } catch (SecurityException e) { call.reject("locked"); return; }
            } else {
                BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
                BitmapFactory.decodeFile(part.getPath(), o);
                if (o.outWidth < 1 || o.outHeight < 1) { call.reject("unread"); return; }
                r.put("kind", "photo"); r.put("pages", 1);
            }
            if (!part.renameTo(to)) { call.reject("full"); return; }
            call.resolve(r);
        } catch (java.io.IOException e) { call.reject(folder().getUsableSpace() < 5_000_000 ? "full" : "unread"); }
        finally { part.delete(); }
    }

    private static boolean isPdf(File f) throws Exception {
        byte[] b = new byte[1024]; int n;
        try (InputStream in = new FileInputStream(f)) { n = in.read(b); }
        return n > 4 && new String(b, 0, n, "ISO-8859-1").contains("%PDF-");
    }

    /** One page as a JPEG, `width` wide. */
    @PluginMethod
    public void page(PluginCall call) {
        String id = call.getString("id"); int n = call.getInt("n", 0), width = Math.max(60, Math.min(WIDEST, call.getInt("width", 1080)));
        work.execute(() -> {
            File f = at(id);
            if (f == null || !f.exists()) { call.reject("gone"); return; }
            Bitmap b = null;
            try {
                b = isPdf(f) ? pdfPage(id, f, n, width) : photo(f, width);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 86, out);
                JSObject r = new JSObject();
                r.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)); r.put("w", b.getWidth()); r.put("h", b.getHeight());
                call.resolve(r);
            } catch (Throwable t) { shut(); call.reject("unread"); } finally { if (b != null) b.recycle(); }
        });
    }

    private Bitmap pdfPage(String id, File f, int n, int width) throws Exception {
        if (!id.equals(openId)) {
            shut();
            openFile = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY); openPdf = new PdfRenderer(openFile); openId = id;
        }
        try (PdfRenderer.Page p = openPdf.openPage(Math.max(0, Math.min(openPdf.getPageCount() - 1, n)))) {
            int w = width, h = Math.max(1, Math.round((float) width * p.getHeight() / p.getWidth()));
            if (h > WIDEST * 2) { w = Math.max(1, Math.round((float) w * WIDEST * 2 / h)); h = WIDEST * 2; }
            Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            b.eraseColor(Color.WHITE);
            p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            return b;
        }
    }

    private Bitmap photo(File f, int width) throws Exception {
        int turn = 0;
        try {
            int o = new ExifInterface(f.getPath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
            turn = o == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : o == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : o == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
        } catch (Exception ignored) { }
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getPath(), o);
        int across = turn % 180 == 0 ? o.outWidth : o.outHeight, down = turn % 180 == 0 ? o.outHeight : o.outWidth;
        int w = Math.min(width, across); o.inJustDecodeBounds = false; o.inSampleSize = 1;
        while (across / (o.inSampleSize * 2) >= w) o.inSampleSize *= 2;
        Bitmap raw = BitmapFactory.decodeFile(f.getPath(), o);
        if (raw == null) throw new Exception("unread");
        float k = (float) w / (turn % 180 == 0 ? raw.getWidth() : raw.getHeight());
        int h = Math.max(1, Math.round((float) w * down / across));
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        b.eraseColor(Color.WHITE);
        Matrix m = new Matrix();
        m.postTranslate(-raw.getWidth() / 2f, -raw.getHeight() / 2f); m.postRotate(turn); m.postScale(k, k); m.postTranslate(w / 2f, h / 2f);
        new Canvas(b).drawBitmap(raw, m, new Paint(Paint.FILTER_BITMAP_FLAG));
        raw.recycle();
        return b;
    }

    private void shut() {
        try { if (openPdf != null) openPdf.close(); } catch (Exception ignored) { }
        try { if (openFile != null) openFile.close(); } catch (Exception ignored) { }
        openPdf = null; openFile = null; openId = null;
    }

    @PluginMethod
    public void drop(PluginCall call) {
        String id = call.getString("id");
        work.execute(() -> { if (id != null && id.equals(openId)) shut(); File f = at(id); if (f != null) f.delete(); call.resolve(); });
    }

    /** A copy with its own name where the share sheet may read it; answers its address. */
    @PluginMethod
    public void lend(PluginCall call) {
        String id = call.getString("id"), name = call.getString("name", "File").replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
        work.execute(() -> {
            File f = at(id), d = new File(getContext().getCacheDir(), "lent");
            if (f == null || !f.exists()) { call.reject("gone"); return; }
            try {
                d.mkdirs(); File[] old = d.listFiles(); if (old != null) for (File x : old) x.delete();
                File to = new File(d, name.isEmpty() ? "File" : name);
                try (InputStream in = new FileInputStream(f); OutputStream out = new FileOutputStream(to)) { byte[] b = new byte[65536]; for (int k; (k = in.read(b)) > 0; ) out.write(b, 0, k); }
                JSObject r = new JSObject(); r.put("uri", Uri.fromFile(to).toString()); call.resolve(r);
            } catch (Exception e) { call.reject("full"); }
        });
    }

    @Override protected void handleOnDestroy() { work.execute(this::shut); work.shutdown(); super.handleOnDestroy(); }

    private String displayName(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) { }
        return "";
    }
}
