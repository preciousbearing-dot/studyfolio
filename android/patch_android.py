"""Patches the generated Capacitor project: our icons and activity, version numbers, and release signing.
The signing key is never in this repo. CI decodes it from a GitHub Actions secret.
Usage: python3 patch_android.py <generated android dir> <version code> <version name> [stable|test]
The test channel builds "StudyFolio Test": its own app id, name and update feed, so it installs beside the
stable app and never replaces it (and never sees its notebooks)."""
import os, pathlib, re, shutil, sys
here = pathlib.Path(__file__).resolve().parent
root, vcode, vname = pathlib.Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
channel = sys.argv[4] if len(sys.argv) > 4 else 'stable'
if channel not in ('stable', 'test'):
    sys.exit(f'Unknown channel {channel}')
main = root / 'app/src/main'

def edit(path, pattern, repl):
    s, n = re.subn(pattern, repl, path.read_text(), count=1, flags=re.S)
    if not n:
        sys.exit(f'Could not patch {path.name}: {pattern}')
    path.write_text(s)

# Capacitor's default splash images would clash with ours, so remove every one of them first.
for f in main.glob('res/drawable*/splash.png'):
    f.unlink()
shutil.copytree(here / 'res', main / 'res', dirs_exist_ok=True)
for f in (here / 'native').glob('*.java'):
    shutil.copy(f, main / 'java/app/studyfolio/notebook' / f.name)

g = root / 'app/build.gradle'
edit(g, r'versionCode\s+\d+', f'versionCode {vcode}')
edit(g, r'versionName\s+"[^"]*"', f'versionName "{vname}"')
# Signing is only switched on when CI provides a key (release builds on main).
g.write_text(g.read_text() + '''
if (System.getenv('STUDYFOLIO_KEYSTORE')) {
    android {
        signingConfigs {
            studyfolio {
                storeFile file(System.getenv('STUDYFOLIO_KEYSTORE'))
                storePassword System.getenv('STUDYFOLIO_STORE_PASSWORD')
                keyAlias System.getenv('STUDYFOLIO_KEY_ALIAS')
                keyPassword System.getenv('STUDYFOLIO_KEY_PASSWORD')
            }
        }
        buildTypes { release { signingConfig signingConfigs.studyfolio } }
    }
}
''')
# Target SDK 34 so Android does not force the page under the system bars. Revisit before a Play Store release.
edit(root / 'variables.gradle', r'targetSdkVersion\s*=\s*\d+', 'targetSdkVersion = 34')
# If the app is ever uninstalled, Android offers to keep the notebooks instead of silently deleting them.
edit(main / 'AndroidManifest.xml', r'android:allowBackup="true"', 'android:allowBackup="true" android:hasFragileUserData="true"')
# In-app updater: permission to ask for installs, and a file provider for the downloaded APK. Work that goes on while he is in another app
# (StudyFolioWorkService), and Amani's one message a day, also after the phone was switched off and on (StudyFolioReminder).
manifest = main / 'AndroidManifest.xml'
edit(manifest, r'<application', '''<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <application''')
edit(manifest, r'</application>', '''    <provider android:name=".StudyFolioUpdateProvider" android:authorities="${applicationId}.update" android:exported="false" android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/update_paths" />
        </provider>
        <service android:name=".StudyFolioWorkService" android:exported="false" android:foregroundServiceType="dataSync" android:stopWithTask="false" />
        <receiver android:name=".StudyFolioReminder" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>''')
# Snapping a question (EX-04): Android 11 and later hide the camera app from an app that does not say it looks for one. The camera app takes the
# photo, so no camera permission is asked for. The same holds for the phone's voice (StudyFolioVoicePlugin).
edit(manifest, r'</manifest>', '''    <queries>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>
</manifest>''')
# Upright (spec EDGE-31): Home, Library and the other screens are laid out for a phone held upright. An open notebook lets the
# phone turn (EDGE-30, StudyFolioScreenPlugin).
edit(manifest, r'(<activity\b[^>]*?android:name="\.MainActivity")', r'\1 android:screenOrientation="portrait"')
if channel == 'test':
    edit(g, r'applicationId\s+"app\.studyfolio\.notebook"', 'applicationId "app.studyfolio.notebook.test"')
    strings = main / 'res/values/strings.xml'
    edit(strings, r'<string name="app_name">[^<]*</string>', '<string name="app_name">StudyFolio Test</string>')
    edit(strings, r'<string name="title_activity_main">[^<]*</string>', '<string name="title_activity_main">StudyFolio Test</string>')
    edit(main / 'java/app/studyfolio/notebook/StudyFolioUpdatePlugin.java', r'/releases/download/apk-latest/', '/releases/download/apk-test/')
# An app built from a working branch reads the topics of that branch (topics/), so a topic is tried there before it is on main.
branch = os.environ.get('GITHUB_REF_NAME', 'main')
if re.fullmatch(r'(main|claude)(/[A-Za-z0-9._-]+)*', branch):
    edit(main / 'java/app/studyfolio/notebook/StudyFolioTopicsPlugin.java', r'/studyfolio/main/topics/', f'/studyfolio/{branch}/topics/')
print('patched', root, channel)
