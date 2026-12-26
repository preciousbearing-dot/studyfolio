#!/usr/bin/env bash
# The updater of the app (android/native/StudyFolioUpdatePlugin.java) tried on this machine against a server that breaks off again and again: does it go on
# from the last byte, after a pause, after the app was closed, after no internet; does it begin anew when the file on the server is another one?
# Also compiles every native class against Android 14 and Capacitor. Fetches what it needs into a folder of its own (about 145 MB, the first time).
# Usage: tools/test_updater.sh <folder>
set -eu
R="$(cd "$(dirname "$0")/.." && pwd)"; D="${1:?a folder to keep the libraries in}"; mkdir -p "$D/lib" "$D/aar"; cd "$D"
M=https://repo1.maven.org/maven2; A=https://dl.google.com/android/maven2/androidx
get() { [ -s "$2" ] || curl -sfL --retry 5 --retry-all-errors -o "$2.new" "$1" && mv "$2.new" "$2" || echo "could not fetch $1" >&2; }
get $M/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar android.jar &
get https://registry.npmjs.org/@capacitor/android/-/android-8.0.0.tgz cap.tgz &
for x in org/mockito/mockito-core/5.14.2/mockito-core-5.14.2 net/bytebuddy/byte-buddy/1.15.4/byte-buddy-1.15.4 net/bytebuddy/byte-buddy-agent/1.15.4/byte-buddy-agent-1.15.4 org/objenesis/objenesis/3.3/objenesis-3.3 org/jetbrains/kotlin/kotlin-stdlib/2.0.0/kotlin-stdlib-2.0.0; do get $M/$x.jar lib/$(basename $x).jar & done
for x in annotation/annotation-jvm/1.8.1/annotation-jvm-1.8.1 lifecycle/lifecycle-common-jvm/2.8.4/lifecycle-common-jvm-2.8.4; do get $A/$x.jar lib/$(basename $x).jar & done
for x in core/core/1.15.0/core-1.15.0 activity/activity/1.9.2/activity-1.9.2 fragment/fragment/1.8.4/fragment-1.8.4 appcompat/appcompat/1.7.0/appcompat-1.7.0 webkit/webkit/1.12.1/webkit-1.12.1 coordinatorlayout/coordinatorlayout/1.2.0/coordinatorlayout-1.2.0 lifecycle/lifecycle-viewmodel-android/2.8.4/lifecycle-viewmodel-android-2.8.4 savedstate/savedstate/1.2.1/savedstate-1.2.1 drawerlayout/drawerlayout/1.2.0/drawerlayout-1.2.0 customview/customview/1.1.0/customview-1.1.0; do get $A/$x.aar aar/$(basename $x).aar & done
get $M/org/apache/cordova/framework/14.0.1/framework-14.0.1.aar aar/cordova.aar &
wait
for f in android.jar cap.tgz lib/mockito-core-5.14.2.jar lib/byte-buddy-1.15.4.jar lib/objenesis-3.3.jar aar/cordova.aar; do [ -s "$f" ] || { echo "$f is missing: run it again"; exit 1; }; done
for f in aar/*.aar; do n=$(basename "$f" .aar); [ -s "lib/$n.jar" ] || { unzip -qo "$f" classes.jar -d "aar/$n"; cp "aar/$n/classes.jar" "lib/$n.jar"; }; done
[ -d cap ] || { mkdir cap; tar xzf cap.tgz -C cap; grep -rl VANILLA_ICE cap | xargs sed -i 's/Build.VERSION_CODES.VANILLA_ICE_CREAM/35/g'; }
CP="$D/android.jar:$(ls "$D"/lib/*.jar | tr '\n' ':')"
mkdir -p gen all src out; cat > gen/R1.java <<'X'
package app.studyfolio.notebook; final class R { static final class drawable { static final int ic_note = 1; } }
X
cat > gen/R2.java <<'X'
package com.getcapacitor.android; public final class R { public static final class layout { public static final int capacitor_bridge_layout_main = 1, no_webview = 2, bridge_layout_main = 3, capacitor_bridge_layout_no_webview = 4; } public static final class id { public static final int webview = 1, textView = 2; } public static final class style { public static final int AppTheme_NoActionBar = 1; } }
X
sed -i 's/^package com.getcapacitor.android; public final class R/package com.getcapacitor.android; public final class R/' gen/R2.java; mkdir -p gen/c; mv gen/R2.java gen/c/R.java
javac -nowarn -proc:none -d all -cp "$CP" $(find cap -name '*.java' -path '*main*') $(find gen -name '*.java') "$R"/android/native/*.java 2>&1 | grep -A3 'error' && exit 1
echo 'ok   every native class compiles'
sed 's#https://github.com/preciousbearing-dot/studyfolio/releases/download/apk-latest/#http://127.0.0.1:8791/#' "$R/android/native/StudyFolioUpdatePlugin.java" > src/StudyFolioUpdatePlugin.java
javac -nowarn -proc:none -d out -cp "$D/all:$CP" src/*.java $(find "$R/tests/android" -name '*.java') 2>&1 | grep -A3 'error' && exit 1
java -Dhttp.proxyHost= -Dnet.bytebuddy.experimental=true -cp "$D/out:$D/all:$CP" app.studyfolio.notebook.Try 2>/dev/null
