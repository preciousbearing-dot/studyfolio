"""Patches the generated Capacitor project: our icons and activity, version numbers, and release signing.
The signing key is never in this repo. CI decodes it from a GitHub Actions secret.
Usage: python3 patch_android.py <generated android dir> <version code> <version name>"""
import pathlib, re, shutil, sys
here = pathlib.Path(__file__).resolve().parent
root, vcode, vname = pathlib.Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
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
# In-app updater: permission to ask for installs, and a file provider for the downloaded APK.
manifest = main / 'AndroidManifest.xml'
edit(manifest, r'<application', '''<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <application''')
edit(manifest, r'</application>', '''    <provider android:name=".StudyFolioUpdateProvider" android:authorities="${applicationId}.update" android:exported="false" android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/update_paths" />
        </provider>
    </application>''')
print('patched', root)
