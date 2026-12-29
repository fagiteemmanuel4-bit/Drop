# Drop for Android

This is a native Android project alongside the existing Windows receiver. The app has no launcher entry, so Android does not put a normal app icon in the launcher. Users add **Drop** from the Quick Settings tile picker, then use that tile to turn receiving on or off.

## Included flow

- Android Sharesheet target for one or more files.
- Quick Settings tile that only enables receiving while connected to Wi-Fi.
- Local network discovery using Android Network Service Discovery (mDNS).
- A receiver consent screen before file contents are transferred.
- Received files saved under the app's external files `Received` folder.
- Animated colorful drop and short vibration while the sender's transfer is active.

Both phones need this app installed, Drop enabled on the receiving phone, and a shared Wi-Fi network. Android may ask for notification permission so the receiver can see and answer requests while Drop runs in the background.

## Build

Open this `android` folder in Android Studio with JDK 17 and Android SDK 35 installed, then build the `app` module. This workspace did not have Android Studio, Java, Gradle, or the Android SDK available, so the project has not been compiled or installed on a device here.

## Current limits

Android requires the user to add a Quick Settings tile manually; apps cannot silently place one there. A new install has no launcher icon by design, so users reach Drop through the tile and the Sharesheet. Discovery and transfer work over the same local Wi-Fi network; cross-network relay and iPhone support are not included.

