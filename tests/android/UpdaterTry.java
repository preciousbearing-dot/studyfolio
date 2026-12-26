package app.studyfolio.notebook;
import android.content.*; import android.content.pm.*; import android.net.*; import com.getcapacitor.*; import java.io.*; import java.net.*; import java.nio.file.*; import java.util.*;
import static org.mockito.Mockito.*; import static org.mockito.ArgumentMatchers.*;
class Try {
  static byte[] FILE = new byte[3_000_000]; static volatile int cutAfter = 400_000; static volatile String tag = "\"one\""; static volatile boolean refuse=false; static volatile long sent = 0; static List<String> asked = Collections.synchronizedList(new ArrayList<>());
  static volatile boolean net = true; static int fails = 0;
  static void ok(String w, boolean b, Object... o){ System.out.println((b?"ok   ":"FAIL ")+w+(b?"":" "+Arrays.toString(o))); if(!b) fails++; }
  static void serve() throws Exception { ServerSocket s = new ServerSocket(8791); new Thread(() -> { while (true) try { Socket k = s.accept(); new Thread(() -> one(k)).start(); } catch (Exception e) {} }) {{ setDaemon(true); start(); }}; }
  static void one(Socket k) { try { BufferedReader r = new BufferedReader(new InputStreamReader(k.getInputStream())); String l, p = r.readLine(), range = "", ifr = ""; while (!(l = r.readLine()).isEmpty()) { if (l.toLowerCase().startsWith("range:")) range = l.substring(6).trim(); if (l.toLowerCase().startsWith("if-range:")) ifr = l.substring(9).trim(); }
    OutputStream o = k.getOutputStream();
    if (p.contains("version.json")) { byte[] b = ("{\"code\":140,\"version\":\"0.37.0\",\"bytes\":"+FILE.length+",\"notes\":[\"a\"]}").getBytes(); o.write(("HTTP/1.1 200 OK\r\nContent-Length: "+b.length+"\r\nConnection: close\r\n\r\n").getBytes()); o.write(b); k.close(); return; }
    asked.add(range+"|"+ifr); if (refuse) { o.write("HTTP/1.1 503 No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes()); k.close(); return; }
    int from = range.isEmpty() || (!ifr.isEmpty() && !ifr.equals(tag)) ? 0 : Integer.parseInt(range.replaceAll("[^0-9]","")); boolean part = from > 0;
    o.write(("HTTP/1.1 "+(part?"206 Partial":"200 OK")+"\r\nETag: "+tag+"\r\nContent-Length: "+(FILE.length-from)+"\r\nConnection: close\r\n\r\n").getBytes()); int end = Math.min(FILE.length, from + cutAfter); for (int i = from; i < end; i += 20000) { int n = Math.min(20000, end - i); o.write(FILE, i, n); sent += n; Thread.sleep(8); } o.flush(); k.close(); } catch (Exception e) { } }
  static StudyFolioUpdatePlugin app(File home) throws Exception {
    Context c = mock(Context.class); PackageManager pm = mock(PackageManager.class); ConnectivityManager cm = mock(ConnectivityManager.class); NetworkCapabilities nc = mock(NetworkCapabilities.class);
    when(c.getApplicationContext()).thenReturn(c); when(c.getCacheDir()).thenReturn(new File(home,"cache")); File nb = new File(home,"nb"); nb.mkdirs(); when(c.getNoBackupFilesDir()).thenReturn(nb); when(c.getPackageManager()).thenReturn(pm); when(c.getPackageName()).thenReturn("app.x"); when(c.getSystemService(Context.CONNECTIVITY_SERVICE)).thenReturn(cm);
    when(cm.getActiveNetwork()).thenAnswer(i -> net ? mock(Network.class) : null); when(cm.getNetworkCapabilities(any())).thenReturn(nc); when(nc.hasCapability(anyInt())).thenReturn(true); when(pm.canRequestPackageInstalls()).thenReturn(true);
    PackageInfo in = new PackageInfo(); in.packageName = "app.x"; in.setLongVersionCode(139); when(pm.getPackageInfo(eq("app.x"), anyInt())).thenReturn(in);
    when(pm.getPackageArchiveInfo(anyString(), anyInt())).thenAnswer(i -> { byte[] b = Files.readAllBytes(Paths.get((String) i.getArgument(0))); if (!Arrays.equals(b, FILE)) return null; PackageInfo q = new PackageInfo(); q.packageName = "app.x"; q.setLongVersionCode(140); return q; });
    SharedPreferences sp = mock(SharedPreferences.class); SharedPreferences.Editor ed = mock(SharedPreferences.Editor.class); when(c.getSharedPreferences(anyString(), anyInt())).thenReturn(sp); when(sp.edit()).thenReturn(ed);
    when(ed.putLong(anyString(), anyLong())).thenAnswer(i -> { M.put(i.getArgument(0), i.getArgument(1)); return ed; }); when(ed.putString(anyString(), anyString())).thenAnswer(i -> { M.put(i.getArgument(0), i.getArgument(1)); return ed; }); when(ed.remove(anyString())).thenAnswer(i -> { M.remove(i.getArgument(0)); return ed; }); when(ed.clear()).thenAnswer(i -> { M.clear(); return ed; });
    when(sp.getLong(anyString(), anyLong())).thenAnswer(i -> M.getOrDefault(i.getArgument(0), i.getArgument(1))); when(sp.getString(anyString(), anyString())).thenAnswer(i -> M.getOrDefault(i.getArgument(0), i.getArgument(1)));
    StudyFolioUpdatePlugin p = spy(new StudyFolioUpdatePlugin()); doReturn(c).when(p).getContext(); return p; }
  static Map<String,Object> M = new java.util.concurrent.ConcurrentHashMap<>();
  static JSObject call(java.util.function.Consumer<PluginCall> f) throws Exception { PluginCall k = mock(PluginCall.class); JSObject[] got = new JSObject[1]; boolean[] done = new boolean[1]; doAnswer(i -> { got[0] = i.getArgument(0); done[0] = true; return null; }).when(k).resolve(any()); doAnswer(i -> { done[0] = true; return null; }).when(k).resolve(); doAnswer(i -> { done[0] = true; return null; }).when(k).reject(anyString()); f.accept(k); for (int i = 0; i < 300 && !done[0]; i++) Thread.sleep(10); return got[0]; }
  static JSObject until(StudyFolioUpdatePlugin p, String s, int ms) throws Exception { JSObject o = null; for (long t = System.currentTimeMillis(); System.currentTimeMillis() - t < ms;) { o = call(p::status); if (s.equals(o.getString("state"))) return o; Thread.sleep(30); } return o; }
  static void forget() throws Exception { java.lang.reflect.Field f = StudyFolioUpdatePlugin.class.getDeclaredField("task"); f.setAccessible(true); f.set(null, null); }
  public static void main(String[] a) throws Exception { new Random(1).nextBytes(FILE); serve(); File home = Files.createTempDirectory("t").toFile();
    StudyFolioUpdatePlugin p = app(home); JSObject i = call(p::check); ok("a new version is seen", i != null && i.getBoolean("available"), i); call(p::download); JSObject o = until(p, "ready", 40000);
    ok("cut off again and again, it is whole in the end", "ready".equals(o.getString("state")), o, asked); ok("each time from where it stopped: no byte twice ("+sent+")", sent < FILE.length + 1_000, sent, asked); ok("it asked for the rest", asked.stream().skip(1).allMatch(x -> x.startsWith("bytes=") && x.endsWith("\"one\"")), asked); ok("told outside the app", StudyFolioWorkService.log.contains("told StudyFolio 0.37.0 is ready"), StudyFolioWorkService.log);
    // closed in the middle, opened again
    home = Files.createTempDirectory("t").toFile(); M.clear(); forget(); asked.clear(); sent = 0; cutAfter = 99_000_000; p = app(home); call(p::check); call(p::download); Thread.sleep(500); call(p::cancel); Thread.sleep(200); JSObject s = call(p::status); long kept = s.getLong("kept"); ok("paused, what came is kept ("+kept+")", "idle".equals(s.getString("state")) && kept > 100_000 && !s.getBoolean("wanted"), s);
    call(p::download); Thread.sleep(200); net = false;
    call(p::cancel); M.put("want", 140L); forget(); net = true; p = app(home); call(p::check); s = call(p::status); ok("opened again it knows it was wanted, and how much is here", s.getBoolean("wanted") && s.getLong("kept") >= kept, s); call(p::download); o = until(p, "ready", 20000); ok("and goes on", "ready".equals(o.getString("state")) && sent < FILE.length + 200_000, o, sent);
    // the file on the server changes meanwhile
    home = Files.createTempDirectory("t").toFile(); M.clear(); forget(); asked.clear(); p = app(home); call(p::check); call(p::download); Thread.sleep(400); call(p::cancel); Thread.sleep(150); tag = "\"two\""; new Random(2).nextBytes(FILE); call(p::download); o = until(p, "ready", 20000); ok("another file on the server: it begins anew, never mixes", "ready".equals(o.getString("state")), o, asked);
    // no internet for a while
    home = Files.createTempDirectory("t").toFile(); M.clear(); forget(); net = false; p = app(home); call(p::check); call(p::download); o = until(p, "waiting", 3000); ok("no internet: it waits", "waiting".equals(o.getString("state")), o); net = true; o = until(p, "ready", 20000); ok("and begins when it is back", "ready".equals(o.getString("state")), o);
    System.out.println(fails == 0 ? "ALL PASSED" : fails + " FAILED"); System.exit(fails); }

}
