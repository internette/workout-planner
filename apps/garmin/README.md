# Moonshot on a Garmin fenix 7

The watch app that follows a workout started on the phone app (spec: `docs/specs/watch-app.md`). It's written in
Monkey C, Garmin's language for watch apps.

## Building it

Building needs Garmin's files for the fenix 7, which Garmin's SDK Manager downloads once you sign in with your own
Garmin account. Do this on your own computer; nobody else needs your Garmin sign-in.

1. Install Garmin's **Connect IQ SDK Manager** from developer.garmin.com (Connect IQ, SDK). Open it, sign in, and
   download the latest SDK and, under Devices, the **fenix 7**.
2. Make a developer key, once. It signs the app and stays on your computer (this folder's `.gitignore` keeps it out
   of the repo):

   ```sh
   openssl genrsa -out ~/moonshot_key.pem 4096
   openssl pkcs8 -topk8 -inform PEM -outform DER -in ~/moonshot_key.pem -out ~/moonshot_key.der -nocrypt
   ```

3. Build, from the repo's root (the SDK Manager shows where it put `monkeyc`):

   ```sh
   monkeyc -f apps/garmin/monkey.jungle -d fenix7 -o apps/garmin/bin/Moonshot.prg -y ~/moonshot_key.der
   ```

## Putting it on the watch

1. Plug the watch into the computer with its cable. On a Mac, open it with Garmin Express closed and an app that
   reads Garmin watches, such as OpenMTP.
2. Copy `apps/garmin/bin/Moonshot.prg` into the watch's `GARMIN/APPS` folder, then unplug it.
3. Moonshot is now in the watch's app list (press START on the watch face).

## Using it

Open a workout in the phone app (the phone needs Garmin Connect, paired with the watch), then open Moonshot on the
watch. START is Done set, UP is +30 sec in a rest, holding UP opens Pause, Resume, Skip rest and Finish, and BACK
closes the app.
