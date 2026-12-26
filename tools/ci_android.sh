#!/usr/bin/env bash
# Generates the Android project from build/www and compiles it. Usage: tools/ci_android.sh debug|release [stable|test]
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
TYPE=$1
CHANNEL=${2:-stable}
VERSION=$(python3 -c "import json;print(json.load(open('version.json'))['version'])")
yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null || true
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platforms;android-36" "build-tools;36.0.0" > /dev/null
rm -rf build/android-project && mkdir -p build/android-project
cp -r build/www android/capacitor.config.json build/android-project/
python3 tools/voice_sums.py build/android-project/www/voice --lean   # her recordings are fetched, never put into the app
cd build/android-project
npm init -y > /dev/null
npm install --no-audit --no-fund @capacitor/core@8 @capacitor/cli@8 @capacitor/android@8 @capacitor/app@8 @capacitor/filesystem@8 @capacitor/share@8
npx cap add android
npx cap sync android
python3 "$ROOT/android/patch_android.py" android "${GITHUB_RUN_NUMBER:-1}" "$VERSION" "$CHANNEL"
cd android
TASK=assembleDebug; [ "$TYPE" = release ] && TASK=assembleRelease
# a library server that turns us away or drops the line (run 102: 429 Too Many Requests) is asked again; any other failure stops at once
for try in 1 2 3 4; do
  if ./gradlew $TASK --no-daemon --stacktrace 2>&1 | tee "$ROOT/build/gradle.log"; then exit 0; fi
  if [ "$try" = 4 ] || ! grep -qE "status code (429|5[0-9][0-9])|Connection reset|Read timed out|Connect timed out" "$ROOT/build/gradle.log"; then exit 1; fi
  echo "The library server refused (try $try); waiting $((try * 60)) s"; sleep $((try * 60))
done
