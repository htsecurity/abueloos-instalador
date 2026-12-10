#!/usr/bin/env bash
# Wipe and restart ONLY the installer's own test emulator (abueloos_webinstall, emulator-5580).
# Never touches other emulators or phones and never restarts the adb server (other sessions use it).
set -euo pipefail
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-/opt/homebrew/share/android-commandlinetools}"
SERIAL=emulator-5580
# Default: Android 14. ABUELOOS_AVD=abueloos_webinstall37 runs the same slot on Android 17 (API 37).
AVD="${ABUELOOS_AVD:-abueloos_webinstall}"
LOG="${TMPDIR:-/tmp}/abueloos-webinstall-emu.log"
if adb devices | grep -q "^$SERIAL"; then
  adb -s "$SERIAL" emu kill >/dev/null 2>&1 || true
  for _ in $(seq 1 30); do adb devices | grep -q "^$SERIAL" || break; sleep 1; done
fi
nohup "$ANDROID_SDK_ROOT/emulator/emulator" -avd "$AVD" -port 5580 -no-audio -no-window \
  -no-boot-anim -no-snapshot -wipe-data -memory 2048 -gpu swiftshader_indirect >"$LOG" 2>&1 &
for _ in $(seq 1 120); do
  if [ "$(adb -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
    echo "READY $SERIAL ($AVD, adbd on 127.0.0.1:5581)"; exit 0
  fi
  sleep 2
done
echo "emulator did not boot, see $LOG" >&2; exit 1
