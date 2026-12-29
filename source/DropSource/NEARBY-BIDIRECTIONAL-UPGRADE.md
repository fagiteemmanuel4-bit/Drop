# Drop nearby transfer upgrade

## Current working path

Drop 1.3 already supports Android sending files to a paired Windows receiver over a reachable local network. It uses certificate-pinned TLS, per-device pairing tokens, Windows approval, resumable partial transfers, and retry notifications.

The Android native preview in the repository is a separate Android-to-Android prototype. It currently uses service discovery and raw TCP on a shared Wi-Fi network. It does not speak the 1.3 Windows protocol and must not be presented as the replacement for the stable PC app.

## Product behavior

- Android installs without a launcher icon. The Android Quick Settings tile is the receiving on/off control.
- Android Share targets open Drop's send flow with the selected files.
- Windows remains available from its tray icon and receives Android sends while the receiver is on.
- Windows also needs an explicit Send action (file picker and drag/drop) that can discover a phone with Drop receiving enabled, ask the phone to accept, and transfer files to its Received folder.
- Nearby discovery uses Bluetooth Low Energy or Wi-Fi Direct service discovery. Bulk file data uses a direct Wi-Fi peer-to-peer link when both adapters and operating systems support it.
- Existing same-network TLS transport remains as a fallback. Internet is not required for either local transport.
- Every transfer asks the receiving device to accept unless the user explicitly trusts that sender. Show filenames, total size, sender identity, progress, cancel, completion, and failure. Preserve retry/resume and collision-safe filenames.
- Transfers must be encrypted end-to-end. Do not ship the prototype's unencrypted socket protocol as a production path.
- Keep a user-visible transfer history and a configurable save folder. Offer open, share, and delete actions for received files.
- Provide a clear hardware/OS compatibility result and a fallback when Wi-Fi Direct is unavailable. The UI cannot promise a direct link on every phone or PC.

## Transport and protocol

Use Wi-Fi Direct as the first no-router transport. Android exposes peer discovery, connection, group ownership, and standard socket communication through WifiP2pManager. Windows needs a compatible Windows Wi-Fi Direct implementation. BLE can advertise identity and wake discovery, but should not carry large files.

Do not reuse the preview's anonymous length-prefixed TCP stream. Define a versioned protocol shared by Android and Windows:
1. Discover only devices that advertise a Drop protocol version and temporary session key.
2. Establish a direct network link and run TLS 1.3 where supported (TLS 1.2 minimum otherwise), validating a session key exchanged out of band through the discovery handshake.
3. Exchange device identity, transfer manifest, per-file sizes and hashes.
4. Ask the receiver to accept or decline before sending bytes.
5. Stream files with bounded chunks, progress, cancellation, integrity checks, and resumable offsets.
6. Save to a restricted incoming folder using safe names; never overwrite an existing file silently.
7. Record completion/failure and release the radio/network resources when the receiver turns Drop off.

Pairing trust remains separate from temporary nearby discovery. A new nearby device should not silently become a trusted device.

## Android work

- Add a Wi-Fi Direct transport alongside the current same-network transport.
- Add the NEARBY_WIFI_DEVICES permission for Android 13+, with clear runtime permission explanations. Keep older Android location-permission requirements correct.
- Make the Quick Settings tile start/stop receiving and nearby discovery. Keep the foreground notification while receiving or transferring.
- Keep the launcher hidden while retaining Share targets and a clear system entry point through the tile.
- Move lengthy I/O off the activity and provide accurate per-file and batch progress, cancel, retry, and completion feedback.
- Replace the native preview socket stream with the shared encrypted protocol.

## Windows work

- Keep the current inbound Android receiver and its secure protocol intact.
- Add Windows-to-phone sending, phone receive prompts, progress, cancel, retry, and transfer history.
- Add tray controls for receiving, visibility, and preferred transport.
- Add Wi-Fi Direct discovery and transport only after validating support across actual Windows versions and Wi-Fi adapters. Keep same-network TLS discovery as fallback.
- Show firewall and adapter troubleshooting without exposing the receiver to public networks.

## Release gates

A preview build is not a stable release until Android-to-Android, Android-to-Windows, and Windows-to-Android transfers pass real-device checks. Verify decline, cancel, duplicate names, large files, interrupted transfers and resume, notifications, permissions, Wi-Fi Direct unavailable fallback, and both transport modes. Publish a clearly labeled preview APK and Windows installer together. Do not claim universal device compatibility or end-to-end encryption until these checks pass.