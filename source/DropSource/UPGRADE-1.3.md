# Drop 1.3

## Install and connect

Install the Windows setup, open Drop, and keep the phone and PC on the same reachable local network. Install the included Android APK or download it from the PC using its QR code. Open Drop on Android. Nearby PCs appear by name automatically. Select the PC, compare the fingerprint with Windows Drop Help, then request access.

Windows asks for Deny, Allow once, or Always allow. Always allow remembers the phone across PC restarts. Allow once lasts until Drop on the PC closes. The phone may need to reconnect after a one-time approval expires. You can remove remembered phones from Windows Settings.

Discovery uses local broadcast, multicast and directed UDP searches on the phone's nearby IPv4 subnet. Network isolation, firewall rules and routers can still block discovery. Allow DropEngine.exe on the trusted private network. Ports 47831 and 47834 use UDP, 47832 and 47833 use TCP. QR and manual connection remain available.

## Sending

Select files in another app, tap Share and choose Drop. By default, a paired phone sends immediately. To use shake-to-send, enable it on the Drop connection screen. Share to Drop or choose files inside Drop, then shake while the Drop screen is visible. A short vibration confirms the gesture. Tap Send if motion detection is unavailable.

Android does not give Drop access to a gallery selection until you share it with Drop or choose it in Drop. Motion detection stops when the Drop screen is not visible.

## Received files

Drop defaults to Downloads\Drop on a new installation. It keeps an existing folder on upgrades. Windows attempts to pin the folder to Explorer Home and adds the Drop icon when the folder has no existing customization. Windows may decline the pin request. If needed, right-click the folder in Explorer and choose Pin to Quick access.

## Speed and responsiveness

The receiver streams data to the destination drive, uses a same-volume hard link when supported, and limits progress updates. The Windows orb displays a lightweight placeholder while its video loads. Android uses larger transfer buffers and up to four simultaneous file transfers.

4 GB in 40 seconds requires about 100 MB/s of sustained throughput, or roughly 800 Mb/s before overhead. Wi-Fi, storage, encryption and device limits determine actual speed. No physical phone or network throughput was measured for this build.

## Design and signing

The supplied desktop redesign archive could not be read in this environment. The Android screen was updated using Drop's existing colors and rounded controls. Reattach the archive inside the workspace for an exact visual comparison.

The APK uses the same local evaluation signing key as 1.2. Public distribution needs a protected production signing key and an Authenticode-signed Windows installer. Android updates must retain the same signing identity. See README.md for build requirements.
