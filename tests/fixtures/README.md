# Fixtures

Real output captured on 2026-12-10 from the installer's own test emulator
(`emulator-5580`, AVD `abueloos_webinstall`, Android 14 / API 34, Google APIs image), with plain `adb -s emulator-5580 shell <command>`.

| File | Command | State of the phone |
| --- | --- | --- |
| `dumpsys-account.fresh.txt` | `dumpsys account` | just wiped, 1 user, 0 accounts |
| `dumpsys-account.two-users.txt` | `dumpsys account` | after `pm create-user test` |
| `dumpsys-device-policy.fresh.txt` | `dumpsys device_policy` | just wiped, no device owner |
| `dumpsys-device-policy.provisioned.txt` | `dumpsys device_policy` | device owner = org.abueloos.os |
| `pm-list-users.fresh.txt` / `.two-users.txt` | `pm list users` | 1 user / after `pm create-user test` |
| `dumpsys-battery.txt` | `dumpsys battery` | emulator default |
| `role-home.fresh.txt` / `.provisioned.txt` | `cmd role get-role-holders --user 0 android.app.role.HOME` | before / after provisioning |
| `dpm-set-device-owner.success.txt` | `dpm set-device-owner org.abueloos.os/.AbueloDeviceAdminReceiver` | first time, exit 0 |
| `dpm-set-device-owner.already-owner.txt` | same, run a second time | exit 255 (first 4 lines) |
| `dpm-set-device-owner.accounts.txt` | same, seconds after a wipe and reboot (see note) | exit 255 (banner + exception line) |
| `dpm-set-device-owner.several-users.txt` | same, with a second user on the phone | exit 255 (first 4 lines) |
| `dpm-set-device-owner.unknown-admin.txt` | same with a receiver that does not exist | exit 255 (first 4 lines) |

`dpm-set-device-owner.accounts.txt` is the answer emulator-5580 gave right after a wipe, while `dumpsys account` listed
0 accounts (Android 14's account check had not caught up after boot). The text was copied from the installer's own log
of that run (test-results/emulator-install-fresh.log), so it has the banner and the exception line but no stack frames.

The files ending in `.synthetic.txt` are NOT captures.

- `dumpsys-account.with-accounts.synthetic.txt`: the emulator has no accounts and none can be added without a real
  login, so this is the real two-user dump with `Account {...}` lines added by hand.
- `dpm-set-device-owner.miui-security.synthetic.txt`: no Xiaomi was connected. The exception line is the one the OwnDroid
  README (github.com/BinTianqi/OwnDroid, "MIUI & HyperOS") documents for `dpm set-device-owner` when "USB debugging
  (Security settings)" is off; the banner and the stack frames were written by hand.

Added on 2026-12-11 (same emulator, issue #10 of the public repo: «más de un usuario» on a Realme):

| File | Command | State of the phone |
| --- | --- | --- |
| `dumpsys-user.clone-and-second.txt` | `dumpsys user` | after `pm create-user --profileOf 0 --user-type android.os.usertype.profile.CLONE clone` and `pm create-user test` |
| `pm-list-users.clone-and-second.txt` | `pm list users` | same state |
| `pm-remove-user.success.txt` | `pm remove-user 10` | the clone profile above |
| `pm-remove-user.missing.txt` | `pm remove-user 999` | no user 999 on the phone (exit 1) |
| `dpm-set-device-owner.admin-being-removed.txt` | `dpm set-device-owner …` | retried seconds after a refusal for extra users (exit 255, first 3 lines) |

A clone profile alone is enough for `dpm set-device-owner` to answer "already several users on the device".
| `dumpsys-user.removing.txt` | `dumpsys user`, cut to the two `UserInfo` blocks' first lines | 1 s after `pm remove-user 16`; the line disappeared after 5 s |
