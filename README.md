# Studio5

Studio5 is an offline Android app for managing a studio's clients, schedule, attendance and payments.

This checkout is at the Phase 1 platform check. The browser preview uses a disposable sample record. The Android build has a separate SQLite database for synthetic test records.

## VM preview

Use Node 24.22.3 and npm 11.19.1, pinned in `.nvmrc` and `package.json`.

```powershell
npm ci
npm run check
npm run build
npm run preview
```

Open the URL printed by Vite. Use `npm run dev` for live editing. If the VM's PowerShell blocks the npm shim, put the installed Node version first on the current shell's PATH and use `npm.cmd`.

```powershell
$studioNode = Join-Path $env:LOCALAPPDATA 'Author Software\nvm\installs\v24.22.3'
$env:Path = "$studioNode;$env:Path"
node --version
npm.cmd --version
```

The preview can switch between Serbian Latin and English, format the current Belgrade time and sample dinars, update the in-memory test record and measure Web Crypto PBKDF2. Only the language selection survives reload.

## Android platform check on the physical host

| Tool or target | Candidate |
| --- | --- |
| Web stack | Svelte 5.59.2, TypeScript 5.9.3, Vite 8.4.0 |
| Android bridge | Capacitor 8.6.3, community SQLite 8.1.1 |
| Java and Gradle | JDK 21, Android Gradle Plugin 8.13.0, Gradle wrapper 8.14.3 |
| SDK | Compile and target API 36, provisional device minimum API 29 |
| WebView | Provisional Chrome 107 floor, with Vite `chrome107` and Capacitor `minWebViewVersion: 107` |
| App ID | `com.studio5.app.ts` |
| File adapter | Local Capacitor Java plugin using Android's Storage Access Framework, with a candidate 8 MiB native import limit |

Use the same source revision, Node and npm versions on the host. Select JDK 21 for Gradle and configure the SDK with Android platform 36 and Platform-Tools. Run these commands from the checkout in PowerShell.

```powershell
npm ci
npm run android:sync
Push-Location android
java -version
.\gradlew.bat --version
.\gradlew.bat :app:assembleDebug
Pop-Location
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.studio5.app.ts/.MainActivity
```

The debug build uses Android's debug signing key. Use it only for the platform check with synthetic data.

### Checks on physical devices

1. Record the build revision, JDK, SDK, Gradle versions, phone and tablet models, vendor software, Android versions and installed WebView versions. The app displays its device and WebView details.
2. Cold-start in airplane mode. Switch languages and check Serbian diacritics, 24-hour time, RSD and the Belgrade calendar date. Check both orientations, the system bars and larger system text.
3. Save a test record. Force-stop and reopen the app, then compare its timestamp. Run **Check SQLite** and verify all three results, including two writes disappearing after rollback.
4. Run **Measure PBKDF2** and record the first derivation time on each device. Background the app, lock the screen and return, then repeat with the document picker open. Record elapsed time and whether the app observed the picker and screen-off event. Include switching to another app while the picker is open. The picker flag reports its state when Studio5 paused, so it cannot establish whether the owner switched apps during that pause.
5. Save the sample JSON to a device-local folder and open it again. Verify the byte count and Serbian characters. Cancel both pickers. Test a document over 8 MiB and a provider that fails a read or write. Check that cancellation and errors are distinguishable. Try the intended vendor pickers and verify that the provider allows immediate read-back of the created document.

The VM can generate and sync the Android project using Capacitor. Physical device checks (including vendor skins, vendor file pickers and larger system text on the oldest intended phone and tablet) remain pending before locking the final release minimums.

### Recorded host build and emulator check

- **Revision and toolchain:** `277b62a` (`js_based`), Node `v24.22.3`, npm `11.19.1`, Microsoft OpenJDK `21.0.13.1 LTS`, Gradle wrapper `8.14.3`, Android Gradle Plugin `8.13.0`, Android SDK Platform 36 (revision 2). If `ANDROID_HOME` is not set in the shell, point the gitignored `android/local.properties` `sdk.dir` to the local Android SDK before running Gradle.
- **API 36 emulator (`Google sdk_gphone64_x86_64`, Android 16, `com.google.android.webview 133.0.6943.137`):**
  - Cold-start in airplane mode succeeded; Serbian Latin (`Srpski`, `12.500 RSD`, diacritics) and English (`RSD 12,500`) switched cleanly with `Europe/Belgrade` dates and clean portrait and two-column landscape layouts.
  - SQLite marker persisted across force-stop and offline reopen; **Check SQLite** passed `PRAGMA foreign_keys = ON`, invalid foreign-key rejection and two-write transaction rollback.
  - Web Crypto PBKDF2 first derivation completed in `176 ms`, with valid and invalid PIN checks passing.
  - Lifecycle events reported monotonic elapsed time and expected flags for document picker return (`11625 ms`, `picker = true`), Home background (`2076 ms`, `picker = false`) and screen-off/wake (`2617 ms`, `screenOff = true`).
  - SAF save (`96 B` with read-back verification), reopen (`96 B`, Serbian diacritics match), picker cancel (distinct from errors) and native `8 MiB` rejection on a `9 MiB` test file all passed.
- **API 29 stock emulator (`Medium Phone API 29`, `com.google.android.webview 74.0.3729.185`):**
  - Blocked by `minWebViewVersion: 107` and failed JS parsing on modern syntax (`?.`) in both the Capacitor 8 bridge and Vite `chrome107` bundle, confirming that Android 10 support requires a Play-updated Android System WebView (≥ 107).

