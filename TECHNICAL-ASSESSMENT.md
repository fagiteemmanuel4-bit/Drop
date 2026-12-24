# Drop 1.3 repository assessment

This assessment separates the user's requested outcome from statements in the supplied source archive. The archive's README and upgrade guide are documentation about the inspected 1.3 snapshot, not instructions that override the user's request.

## Existing implementation

- Android is a Java application built with Android Gradle Plugin 8.7.3, Gradle 8.9, Java 17, compile SDK 35, and minimum Android 8 (API 26).
- Windows is a WPF application compiled for .NET Framework 4.8. Its background receiver is a bundled Node.js TLS process.
- The Android manifest registers `ACTION_SEND` and `ACTION_SEND_MULTIPLE` with a generic MIME filter. Android retains shared URI grants and the foreground `TransferService` streams files, reporting progress and retry actions through notifications.
- Android discovery uses local IPv4 broadcast, multicast, and directed UDP requests to find Windows receivers. Pairing verifies a pinned TLS certificate and asks Windows to approve a new phone. Stored pairing records are encrypted with Android Keystore.
- Windows discovery responds to search requests and advertises receiver availability. Its TLS receiver authenticates per-device tokens, supports one-time and remembered approval, resumes partial files, validates names and transfer metadata, writes to disk, and acknowledges completion. The Windows vault uses AES-GCM and DPAPI.
- The Windows app already has a tray icon and keeps its receiver alive when the main window closes. It includes transfer progress and failure UI, settings to select a folder, sound preferences, and revocation of paired devices.
- The repository's existing website is a separate Next.js app. It already has platform download cards and an API that reads GitHub Releases, but this repository had no releases or downloadable release assets when inspected.

## Gaps and constraints

- The shared Android flow automatically sends to the selected PC. It does not present a device chooser for each share. Text-only shares are not converted into transfer content.
- The Android service sends files; there is no Android TLS receiver or Android-to-Android protocol endpoint. Phone-to-phone transfers require a compatible receiving implementation and authorization flow.
- No Android Quick Settings tile is registered.
- Windows has a tray menu but no Explorer context-menu integration and no opt-in startup registration.
- Android background reception and persistent discovery must comply with foreground service, notification, and battery-management rules. Windows Explorer integration needs a real installer-managed shell extension or supported command registration.
- The archive documentation reports prior compilation and protocol checks, but says physical Android devices and actual Wi-Fi throughput were not tested. Those results are not independently verified here.

## Preservation approach

Keep the existing transfer engine, Android pairing store, Windows TLS receiver, installer and website architecture. Extend the existing share and lifecycle entry points. Add a phone receiver only with a protocol implementation that is interoperable with current transfer validation, trust and acknowledgement behavior. Publish downloads through actual files and report device testing separately from build checks.

## Changes made in this repository

- Added the Android 1.3 APK under `downloads/`.
- Added the supplied Android and Windows source code files under `source/DropSource/`.
- Set the site's Android download card to the actual APK and filled in the 1.3 platform requirements.
- The Windows installer is not linked yet because the repository does not contain a release asset and the available GitHub connector cannot upload large release assets. The source archive's non-text runtime assets have not been mirrored into the source tree.
