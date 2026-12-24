For the new connection, folder and shake features, see UPGRADE-1.3.md.

# Drop 1.3.0

Drop sends files from Android to a Windows PC over a reachable local network. The Windows app stays in the system tray after its window closes. Android is used for pairing and the system Share menu.

## Install and pair

1. Run DropSetup-1.3.exe on a 64-bit Windows 10 or 11 PC with .NET Framework 4.8. The branded setup interface detects verified previous Drop installations and offers an upgrade. Setup installs for the current user and creates a desktop shortcut.
2. Open Drop and choose the download folder. Allow DropEngine.exe through Windows Defender Firewall on your trusted private network when prompted. Discovery uses UDP 47831, transfers use TCP 47832, and local phone setup uses TCP 47833.
3. Connect the phone to the same reachable Wi-Fi or hotspot. Scan the Windows QR with the phone camera. The local page offers Open Drop and pair or Download Drop for Android. Android 8 or newer requires the user to approve installation and may ask for permission to install from the browser. Browser policies can block automatic opening or downloading, so use the buttons if needed.
4. After installing, return to the page and tap Open Drop and pair. You can also install the APK from the Windows Start menu shortcut named Drop for Android, then use the in-app QR scanner. No internet is required.
5. If the camera does not recognize the code, use a QR scanner that opens web links or Drop's in-app scanner after installing the APK. Grant camera and notification permission when asked.
6. Close the Android app. In Photos, Files or another app, select one or more files, tap Share, then Drop. The selected paired PC receives the files in the background.

## Test

- Send a photo and check the selected Windows download folder. The compact floating orb loops the muted video and smoothly shrinks as the batch progresses. The separate transfer sound plays once per batch.
- Send several files together. Check the Android notification and the Windows file count. Drag the overlay to move it.
- Send the same filename twice. Drop keeps both files with a numbered suffix.
- During a large transfer, disconnect the phone from Wi-Fi. Restore the connection and use Retry in the Android notification. While the phone is still waiting for a retry, the Windows error panel can also request one. Windows plays the error sound once for the batch and opens the failure panel.
- Close the Windows window and send again. The receiver stays available in the tray. Use the tray menu to quit Drop completely.
- To change the folder or revoke a phone, open Settings on Windows. Android can switch between paired PCs from its connection screen.

## Network troubleshooting

Guest Wi-Fi and hotspot isolation can block device-to-device traffic. Try manual pairing if discovery broadcasts are blocked. Enter the IP, port and code shown on Windows. Verify the fingerprint in the Android prompt against the fingerprint in Windows Help before accepting. If the PC has multiple adapters, check that the displayed IP is reachable from the phone. A VPN can change adapter routing.

The local setup page and APK use HTTP. Use a trusted private network. Before installing, compare the APK SHA-256 shown in Windows Drop Help with the downloaded APK using a trusted checksum tool. The page also displays a checksum, but an attacker on the network could alter that page. Android verifies APK signatures on installation, but a first installation has no prior Drop signature to compare. The QR's pairing secret is in the URL fragment and is not sent in HTTP requests.

The Windows process must be running, either visibly or in the tray. A firewall rule may require an administrator on managed PCs. Avoid opening the ports to the public internet.

## Upgrading Windows

Close any active transfers before upgrading. Setup searches the current user's Programs folder for Drop installations with the Drop installation marker and matching product metadata. It stops verified Drop processes, replaces packaged files and removes other verified Drop installations. It preserves downloads, pairing data and unrelated files. Unverified folders and unrelated shortcuts are never removed. The Android APK is updated for local QR pairing.

## Transfer behavior and security

The Android sender streams up to three files concurrently over TLS. It uses a pinned SHA-256 certificate fingerprint established through the QR or verified manually. Pairing issues a random per-device token. Windows protects its identity and vault key with Windows DPAPI and encrypts the device vault with AES-GCM. Android stores pairing credentials encrypted with Android Keystore.

Partial data is retained for retries. The sender checks the saved offset before resuming. Completed IDs are idempotent and duplicate filenames are preserved. Some document providers do not report file size. Those files are first copied to Android cache, which needs free space. A provider may revoke access to shared files after the source app closes. Re-share those files if a retry cannot read them.

QR codes contain a pairing secret. Show them only to people you trust. The code changes when the Windows receiver restarts. Pairing tokens can be revoked in Windows Settings. Discovery announcements are unauthenticated and are only used to locate a PC whose certificate is then verified.

The video uses Windows media playback. Windows N editions may need the Media Feature Pack. If playback fails, Drop still shows progress and plays the separate sound. Sound can be disabled in Windows Settings.

## Build from source

### Android

Install JDK 17, Android SDK Platform 35 and Build Tools 35.0.0. The Gradle project uses Android Gradle Plugin 8.7.3 and Gradle 8.9. Open the android folder in Android Studio or run the following with a matching Gradle installation.

```powershell
gradle -p android :app:assembleRelease
```

The default release output is unsigned. For the standalone PowerShell build, obtain ZXing Core 3.5.3 from Maven Central and set JAVA_HOME, DROP_STORE_PASSWORD and optionally DROP_KEY_PASSWORD and DROP_KEY_ALIAS. Supply your own keystore.

```powershell
$env:JAVA_HOME = 'C:\path\to\jdk-17'
$env:DROP_STORE_PASSWORD = Read-Host 'Keystore password'
& .\android\Build-Android.ps1 -Sdk 'C:\Android\Sdk' -ZxingJar 'C:\deps\core-3.5.3.jar' -Keystore 'C:\keys\drop.jks'
```

The provided APK is signed with a local evaluation key. For public releases, create and protect your own signing key or use Play App Signing. Android updates must use the same signing identity as the installed application. Changing keys requires uninstalling the old app, which removes its local data. Keep private keys and passwords out of source control.

### Windows

Use 64-bit Windows with .NET Framework 4.8 and the official Node.js 24 Windows x64 distribution. Set DROP_NODE_EXE to node.exe. The build embeds that runtime and its license in the installer. Build the Android APK first.

```powershell
$env:DROP_NODE_EXE = 'C:\path\to\node.exe'
& .\windows\Build-Windows.ps1 -AndroidApk 'C:\path\to\Drop-Android.apk'
```

The installer is written under build/windows by default. The Windows build uses the .NET Framework C# compiler, WPF and a bundled Node TLS receiver. Keep the Node license matched to the runtime version when updating it.

The protocol integration test uses Node.js and a temporary test certificate. Build windows/tests/MakeIdentity.cs with the .NET Framework compiler, run it with a path to a test PFX, then run windows/tests/protocol-test.cjs with a writable test directory and the PFX path.

## Distribution

The installer and executable are unsigned for evaluation. For public distribution, sign Drop.exe, DropEngine.exe where appropriate, and DropSetup.exe with an Authenticode certificate and trusted timestamp. Windows SmartScreen reputation can still affect newly signed downloads. Review third-party licenses and confirm distribution rights for the supplied video, audio, fonts and icons.

Build verification covered APK signature verification, Windows compilation, installer extraction and local protocol tests. Physical Android devices, actual Wi-Fi throughput and Windows media playback on other PCs were not tested.
