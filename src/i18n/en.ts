import type { DeviceOwnerFailureReason } from '../core/types'
import { isCount } from './es'
import type { Dictionary, ErrorCopy } from './es'

const plugCableHint = 'If it asks "Allow USB debugging?", tick "Always allow from this computer" and tap "Allow".'
const skipAccountHint = 'Look for "Skip". If you skip Wi-Fi, the phone normally stops asking for the account.'

const ownerFailedTitle = 'AbueloOS could not be made the owner of the phone'
const ownerFailedState = 'The app is installed, but the phone is not protected yet.'
const findAccountsHint =
  'search for "accounts" in the Settings search box (it is usually called "Passwords & accounts", "Accounts and backup" or "Accounts & sync")'
const reportWithDetails = 'report it on GitHub with the "Technical details" below'

/** Why Android refused to make AbueloOS the device owner. One explanation per cause: the fix is different each time. */
const deviceOwnerReasons: Record<DeviceOwnerFailureReason, ErrorCopy> = {
  has_accounts: {
    title: ownerFailedTitle,
    body: `The phone says it still has an account, and Android only allows this on a phone with none. ${ownerFailedState}`,
    tips: [
      `On the phone, ${findAccountsHint}. If there is an account, remove it and press "Retry".`,
      'If it keeps failing, factory reset the phone, do not add any account and start again.',
    ],
  },
  extra_users: {
    title: ownerFailedTitle,
    body: `The phone says it has more than one user, and Android only allows this with one. ${ownerFailedState}`,
    tips: [
      'Press the button below: it looks for the hidden user and removes it from here, without resetting the phone.',
      'If that does not work, search Settings on the phone for "clone", "private", "second space" and "users", and remove what you find (cloned apps, private space, guests, work profile). Then press "Retry".',
      'If it still fails, factory reset the phone and start again without cloning any app.',
    ],
  },
  already_has_owner: {
    title: ownerFailedTitle,
    body: 'The phone says it already has an owner. This is common on company phones or phones that had a management app. The app is installed, but AbueloOS is not the owner.',
    tips: [
      'The previous owner can only be removed if you factory reset the phone. Then start again without adding any account.',
      'If it is a company phone, ask the company first: it may not be allowed.',
    ],
  },
  unknown_admin: {
    title: ownerFailedTitle,
    body: 'The copy of AbueloOS that was installed is not the one this installer expects. It is not about your phone, and resetting it will not fix this.',
    tips: [`Stop here and ${reportWithDetails}.`],
  },
  shell_restricted: {
    title: ownerFailedTitle,
    body: `The phone does not let this change be made over the cable. It happens on Xiaomi, Redmi and POCO phones when one setting is off. ${ownerFailedState} There is no need to reset it.`,
    tips: [
      'On the phone, open Developer options (usually in Settings › Additional settings), turn on "USB debugging (Security settings)" and press "Retry" here.',
      'If the phone asks for a SIM card, internet or a Xiaomi account to turn it on, do it. Then sign out of that account in Settings, without resetting the phone, and press "Retry": no account may remain.',
      `If your phone is another brand or this does not work, ${reportWithDetails}. We have not tested this on a real Xiaomi.`,
    ],
  },
  account_check_not_ready: {
    title: ownerFailedTitle,
    body: `The phone keeps answering that it has accounts, but the installer looked and there are none. This usually happens when the phone has just been turned on and has not finished starting. ${ownerFailedState}`,
    tips: [
      'Wait a minute with the phone on and press "Retry".',
      `If it is still the same after two or three tries, ${reportWithDetails}. There is no need to erase the phone again.`,
    ],
  },
  other: {
    title: ownerFailedTitle,
    body: `The phone refused the change and we do not know why; its maker may block it. ${ownerFailedState}`,
    tips: [
      'Wait a minute and press "Retry": a phone that has just been turned on sometimes refuses at first.',
      'On Xiaomi, Redmi or POCO: turn on "USB debugging (Security settings)" in Developer options and retry.',
      `If it is still the same, ${reportWithDetails}. Erasing the phone again does not usually fix it.`,
    ],
  },
}

const phoneToPhoneNote =
  'From another Android phone with Chrome it is untested and may not work; it would need a USB-C to USB-C cable or an OTG adapter.'

/** The phone answered in a way the installer cannot read. Removing things or resetting again changes nothing. */
const unreadableFix =
  'The phone answered in a way the installer does not understand. Press "Check again". If it stays the same, do not reset it again: that will not fix it. Tell us through "Report a problem", below, with the brand, model and Android version shown above.'

export const en: Dictionary = {
  meta: {
    title: 'AbueloOS installer',
  },
  common: {
    productName: 'AbueloOS',
    productRole: 'Installer',
    opensInNewTab: '(opens in a new tab)',
    skipToContent: 'Skip to content',
  },
  language: {
    label: 'Language',
    es: 'Español',
    en: 'English',
  },
  demo: {
    banner: 'DEMO: no phone is connected',
    detail: 'What you see is a simulation. Nothing gets installed.',
    exit: 'Go to the real installer',
  },
  emulator: {
    banner: 'EMULATOR: a test phone inside the computer',
    detail: 'The install is real, but no phone is plugged in with a cable.',
  },
  rail: {
    label: 'Installation steps',
    stages: {
      prepare: 'Prepare the phone',
      connect: 'Connect',
      check: 'Check',
      install: 'Install',
      done: 'Done',
    },
    position: (current, total, name) => `Step ${current} of ${total}: ${name}`,
    notStarted: (total) => `${total} steps. You have not started yet.`,
    done: 'done',
    current: 'current step',
    pending: 'pending',
  },
  start: {
    tag: 'Trial version',
    title: "Install AbueloOS on your grandparents' phone",
    lead: 'AbueloOS turns an Android phone into a simple phone with big buttons, made for older people. This page installs it over a cable and guides you step by step.',
    trialNote:
      'This is a trial version. So far it has only been tested on an Android emulator (a simulated phone on a computer), not on real phones, so it may fail on yours. If something fails, the page tells you what to try.',
    warningTitle: 'Everything on the phone is erased',
    warningItems: [
      'The phone must be factory reset and have no Google account. Before that, save the photos, contacts and anything you want to keep.',
      'AbueloOS becomes the owner of the phone: it decides what can be touched so nothing gets misconfigured. It cannot be uninstalled like a normal app.',
      'To undo it, release the phone from its FAMILIA screen. If that does not work, it has to be factory reset from recovery mode, and everything is erased again.',
    ],
    needTitle: 'What you need',
    needItems: [
      'A USB cable that carries data. Some cables only charge.',
      "Your grandparent's Android phone, with Android 9 or newer.",
      `Chrome or Edge on a computer. ${phoneToPhoneNote}`,
    ],
    browserOk: 'This browser works.',
    browserBadTitle: 'This browser cannot do it',
    browserBadBody:
      `Talking to the phone over the cable needs Chrome or Edge on a computer. ${phoneToPhoneNote} iPhone, Safari and Firefox cannot do this.`,
    browserBadNext: 'Copy the address of this page and open it in Chrome or Edge.',
    copyAddress: 'Copy the address',
    addressCopied: 'Address copied',
    copyFailed: 'Could not copy. Copy it by hand from the address bar.',
    begin: 'Start',
    seePreparation: 'See how to prepare the phone',
  },
  prepare: {
    title: 'Prepare the phone',
    lead: 'These are five steps you do on the phone. Tick each one when you finish it.',
    brandLabel: 'Which brand is the phone?',
    brands: {
      xiaomi: 'Xiaomi, Redmi or POCO',
      samsung: 'Samsung',
      motorola: 'Motorola',
      generic: 'Another brand',
    },
    hintLabel: 'On your phone:',
    hintNote: 'These hints are a guide: we have not checked them on any real phone, and menus change from model to model. If you cannot find something, use the search box in Settings.',
    steps: {
      factory_reset: {
        title: 'Factory reset the phone',
        body: 'Everything on it is erased. First save the photos, contacts and anything you want to keep.',
        hints: {
          xiaomi: 'Usually in Settings › About phone › Factory reset. Or search for "reset" in Settings.',
          samsung: 'Usually in Settings › General management › Reset. Or search for "reset" in Settings.',
          motorola: 'Usually in Settings › System › Reset options. Or search for "reset" in Settings.',
          generic: 'Search for "reset" in Settings. It is usually inside System.',
        },
      },
      no_google_account: {
        title: 'Finish the welcome screens without adding a Google account',
        body: 'When the phone asks for a Google account, skip that step. You can skip Wi-Fi too.',
        hints: {
          xiaomi: 'Look for "Skip". If it also asks for a Xiaomi account, skip that too.',
          samsung: 'Look for "Skip". If it also asks for a Samsung account, skip that too.',
          motorola: skipAccountHint,
          generic: skipAccountHint,
        },
      },
      build_number: {
        title: 'Tap "Build number" 7 times',
        body: 'This reveals a hidden menu: "Developer options".',
        hints: {
          xiaomi: 'Usually Settings › About phone › tap "OS version" or "MIUI version" 7 times.',
          samsung: 'Usually in Settings › About phone › Software information.',
          motorola: 'Usually in Settings › About phone, at the very bottom.',
          generic: 'Usually in Settings › About phone. Or search for "build" in Settings.',
        },
      },
      usb_debugging: {
        title: 'Turn on "USB debugging"',
        body: 'It is the permission that lets a computer install things on the phone over the cable.',
        hints: {
          xiaomi:
            'Usually in Settings › Additional settings › Developer options. Some Xiaomi phones also need "USB debugging (Security settings)" and "Install via USB". If the phone asks for a SIM card, internet or a Xiaomi account to turn them on, do it. Then sign out of that account in Settings, without resetting the phone, before you connect: the installer needs no account to remain. Not tested on a real Xiaomi.',
          samsung:
            'Usually in Settings › Developer options, at the very bottom. If the switch is greyed out or will not turn on, first turn off "Auto Blocker" in Settings › Security and privacy (or search for "Auto Blocker" in Settings), then try again.',
          motorola: 'Usually in Settings › System › Developer options.',
          generic: 'Usually in Settings › System › Developer options. Or search for "debugging" in Settings.',
        },
      },
      plug_cable: {
        title: 'Plug the phone in with the cable',
        body: 'Use a cable that carries data. Connect it to the device where you are reading this page and keep the phone screen unlocked.',
        hints: {
          xiaomi: plugCableHint,
          samsung: plugCableHint,
          motorola: plugCableHint,
          generic: plugCableHint,
        },
      },
    },
    progress: (done, total) => `${done} of ${total} steps ticked`,
    continue: 'Continue',
    continueHint: 'Tick the five steps to continue.',
    back: 'Back to the beginning',
  },
  connect: {
    title: 'Connect the phone',
    lead: 'Press the button. The browser opens a window with a list: pick the phone and press "Connect".',
    button: 'Connect the phone',
    choosingTitle: 'Pick the phone in the browser window',
    choosingBody: 'Then look at the phone. If it asks "Allow USB debugging?", tap "Allow".',
    waitingTitle: 'Look at the phone: tap Allow',
    waitingBody:
      'First tick "Always allow from this computer", so the phone does not ask this question again. You have about a minute; after that the page lets you try again.',
    phoneDialogTitle: 'Allow USB debugging?',
    phoneDialogAlways: 'Always allow from this computer',
    phoneDialogDeny: 'Cancel',
    phoneDialogAllow: 'Allow',
    readingTitle: 'Reading the phone',
    readingBody: 'Do not touch the cable.',
    downloading: (percent) => `Downloading AbueloOS: ${percent}%`,
    helpSummary: 'Is the phone missing from the list?',
    helpItems: [
      'Check that the cable carries data. Try another cable or another USB port.',
      'Unlock the phone screen.',
      'Check that "USB debugging" is turned on.',
      'On a Samsung, check that "Auto Blocker" is off (Settings › Security and privacy).',
      'Unplug the cable and plug it in again.',
      'If you are using another phone instead of a computer: it has to be a USB-C to USB-C cable or an OTG adapter, and it may not work.',
    ],
    tryThis: 'What you can try',
    retry: 'Try again',
    retryDownload: 'Download again',
    terminalSummary: 'If you know how to use the terminal',
    terminalBody: 'Stop the adb server with this command and try again:',
    back: 'Back to preparing the phone',
  },
  check: {
    title: 'Is this the phone?',
    lead: 'This is what the connected phone reports. Check that it is the one you want to convert.',
    compareHint:
      'The phone may report its brand and model as a code (for example SM-A125F) instead of the name on the box. If in doubt, compare the model with the one shown in the phone\'s Settings: it is usually under "About phone".',
    fields: {
      manufacturer: 'Brand',
      model: 'Model',
      android: 'Android version',
      serial: 'Serial number',
      battery: 'Battery',
    },
    issuesTitle: 'What we saw on the phone',
    noIssues: 'We saw nothing that prevents the install.',
    severity: {
      block: 'Prevents installing',
      warn: 'Warning',
      info: 'Good to know',
    },
    preflight: {
      android_too_old: {
        title: (value) =>
          isCount(value) ? 'The Android on this phone is too old' : 'Could not tell which Android version this phone has',
        fix: (value) =>
          isCount(value)
            ? 'AbueloOS needs Android 9 or newer. It cannot be done with this phone: try a newer one.'
            : `AbueloOS needs Android 9 or newer, and the phone did not say which one it has. ${unreadableFix}`,
      },
      has_accounts: {
        title: (value) => {
          if (!isCount(value)) return 'Could not tell how many accounts this phone has'
          return value === '1' ? 'This phone has 1 account' : `This phone has ${value} accounts`
        },
        fix: (value) =>
          isCount(value)
            ? `Remove them in Settings: ${findAccountsHint}. Or reset the phone and do not add any. Then press "Check again".`
            : unreadableFix,
      },
      other_device_owner: {
        title: () => 'This phone already has another owner',
        fix: (value) =>
          `Another app (${value}) controls this phone. This is common on company phones. It has to be factory reset before starting again.`,
      },
      extra_users: {
        title: (value) =>
          isCount(value) ? `This phone has ${value} users` : 'Could not tell how many users this phone has',
        fix: (value) =>
          isCount(value)
            ? 'There can only be one. You can remove the others from here with the button below, without resetting the phone.'
            : unreadableFix,
      },
      already_provisioned: {
        title: () => 'AbueloOS already owns this phone',
        fix: () =>
          'If you installed it from this page, you can install again to bring it up to date: the same steps are repeated. If it was installed from a computer, this page cannot update it: keep updating it from that computer.',
      },
      low_battery: {
        title: (value) => `The phone is low on battery (${value}%)`,
        fix: () => 'If you can, let it charge for a while first. If it turns off halfway, the install has to be repeated.',
      },
    },
    confirm: 'Yes, this is the phone I want to convert. I know AbueloOS will become its owner.',
    install: 'Install AbueloOS',
    confirmHint: 'Tick the box to be able to install.',
    blockedHint: 'It cannot be installed until the items in red are fixed.',
    recheck: 'Check again',
    rechecking: 'Checking the phone',
    otherPhone: 'Connect another phone',
  },
  install: {
    title: 'Installing AbueloOS',
    keepCable: 'Do not unplug the cable or close this page.',
    watchPhone: 'Glance at the phone now and then: if it asks anything about installing the app, accept it.',
    listLabel: 'Installation steps on the phone',
    steps: {
      download_apk: 'Download AbueloOS',
      install_apk: 'Copy AbueloOS to the phone',
      device_owner: 'Make AbueloOS the owner of the phone',
      three_button_nav: 'Set the three classic buttons at the bottom',
      roles: 'Set it as home screen and as phone app',
      special_permissions: 'Give it the permissions it needs',
      system_settings: 'Adjust the screen, brightness and clock',
      mute_factory_notifications: 'Silence the factory notifications',
      launch: 'Open AbueloOS on the phone',
      verify: 'Check that everything is in place',
    },
    stepStatus: {
      pending: 'Pending',
      running: 'Running',
      ok: 'Done',
      warn: 'Done with a warning',
      failed: 'Failed',
    },
    stoppedAt: (stepName) => `It stopped at the step "${stepName}".`,
    tryThis: 'What you can try',
    retry: 'Retry',
    retryNote: 'You can retry: repeating the install does not break the steps that were already done.',
    reconnect: 'Connect the phone again',
    reportIssue: 'Report it on GitHub',
    reportReminder: 'If you write on GitHub, do not paste personal data: no names, phone numbers or emails. The serial number is not needed either.',
    detailsSummary: 'Technical details',
    detailsEmpty: 'Nothing yet.',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Could not copy. Select the text and copy it by hand.',
  },
  errors: {
    unsupported_browser: {
      title: 'This browser cannot talk to the phone',
      body: `It needs Chrome or Edge on a computer. ${phoneToPhoneNote} iPhone, Safari and Firefox cannot do this.`,
      tips: ['Open this page in Chrome or Edge and start again.'],
    },
    no_device_selected: {
      title: 'You did not pick a phone',
      body: 'The browser window closed without a phone being picked. Nothing has changed.',
      tips: [
        'Press "Connect the phone" again and pick the phone in the list.',
        'If the list is empty, try another cable or another USB port.',
        'Check that "USB debugging" is turned on in the phone.',
      ],
    },
    device_busy: {
      title: 'Another program is using the phone',
      body: 'A program on this computer is holding the connection to the phone. It is usually Android Studio or a tool called adb.',
      tips: [
        'Close Android Studio and any other program for Android phones.',
        'Close other browser tabs that are using the phone.',
        'Unplug the cable, plug it in again and try once more.',
        "On Windows, if none of those programs is open, the USB driver from the phone's maker may be missing.",
      ],
    },
    usb_access_denied: {
      title: 'The computer will not let the page open the phone',
      body: 'The browser can see the phone, but the system does not let it use it. It is not that another program is holding it. Nothing has changed on the phone.',
      tips: [
        "On Windows: the USB driver from the phone's maker is usually missing. Install it from the maker's website, unplug the cable, plug it in again and try once more.",
        'On Linux: the permission to use the phone over USB is missing. Install the Android "udev" rules of your distribution, plug the cable in again and try once more.',
        "If you are using Chrome on another Android phone: accept Android's question about letting Chrome use the USB device.",
        'If none of this fits, report it on GitHub with the "Technical details" below.',
      ],
    },
    unauthorized: {
      title: 'The phone did not give permission',
      body: 'The phone asked "Allow USB debugging?" and nobody answered in time. Nothing was installed.',
      tips: [
        'Unplug the cable and plug it in again. That removes the old question from the phone: do not answer it, it no longer counts.',
        'Unlock the phone, press "Try again" here and pick the phone again.',
        'When the phone asks again, tick "Always allow from this computer" and tap "Allow". You have about a minute.',
      ],
    },
    connection_lost: {
      title: 'The connection to the phone was lost',
      body: 'The cable moved or the phone disconnected.',
      tips: [
        'Check that the cable is firmly plugged in at both ends.',
        'Connect the phone again. If the install was halfway, it can be repeated: it does not break the steps that were already done.',
      ],
    },
    unknown: {
      title: 'Something unexpected failed',
      body: 'We do not know what happened. "Technical details" shows what the phone answered.',
      tips: ['Try again.', 'If it fails again, report it on GitHub with the technical details.'],
    },
    apk_download_failed: {
      title: 'AbueloOS could not be downloaded',
      body: 'The download stopped before anything was installed on the phone.',
      tips: ['Check that you have an internet connection.', 'Try again.'],
    },
    apk_checksum_mismatch: {
      title: 'The AbueloOS download does not match the original',
      body: 'The downloaded file is not the same as the published one, so it is not installed. Nothing was installed on the phone.',
      tips: ['Try again: the download may have been cut short.', 'If it happens again, stop and report it on GitHub.'],
    },
    apk_unofficial_build: {
      title: 'This copy of the installer is not ready to be used',
      body: 'The page was published with a trial build of AbueloOS, not the official one, so it installs nothing. Nothing has changed on the phone.',
      tips: [
        'It is not a problem with your phone or your cable: trying again will not help.',
        'Tell whoever gave you this address, or report it on GitHub.',
      ],
    },
    apk_install_failed: {
      title: 'The phone did not accept AbueloOS',
      body: 'The phone rejected the installation of the app, or did not finish it in time.',
      tips: [
        'Unlock the phone and see if there is a question on the screen. If there is, accept it.',
        'Some Xiaomi phones need "Install via USB" turned on in Developer options. It may ask for a SIM card and a Xiaomi account: turn it on, then sign out of that account in Settings, without resetting the phone.',
        'Check that the phone has free space left.',
      ],
    },
    apk_incompatible_existing: {
      title: 'This phone already has an AbueloOS that this page cannot update',
      body: 'The AbueloOS on the phone was installed another way (from a computer, with another signature) or is newer than the one on this page, and Android does not allow replacing it. Nothing was changed on the phone: it keeps working as before.',
      tips: [
        'Keep updating it the way it was installed: from the computer it was set up with.',
        'Repeating the install from this page will not help: it will fail the same way.',
        'If you no longer have that computer, ask for help on GitHub before changing anything.',
      ],
    },
    // Shown only if a failure arrives without its reason; the screens pick from deviceOwnerReasons.
    device_owner_failed: deviceOwnerReasons.other,
    preflight_blocked: {
      title: 'This phone is not ready yet',
      body: 'Something on the phone prevents the install.',
      tips: ['Connect the phone again and follow what each notice says.'],
    },
  },
  deviceOwnerReasons,
  extraUsers: {
    title: 'Remove the extra users',
    listedLead: 'Besides the main user, the phone has:',
    hiddenLead:
      'The phone does not say which one it is. On Realme, Oppo, OnePlus and Xiaomi it is usually "Clone apps" or "Second space", which create a hidden user. We can look for it and remove it.',
    warning: 'Everything inside them is deleted, for example a cloned WhatsApp. Nothing in the main user is touched.',
    remove: 'Delete these users',
    removeHidden: 'Find and remove the hidden user',
    named: (label: string, name: string) => `${label} ("${name}")`,
    removing: 'Removing users from the phone',
    removed: (count: number) => (count === 1 ? '1 user was removed.' : `${count.toString()} users were removed.`),
    hiddenNotFound:
      'No hidden user was found. Try the steps under "What you can try" and tell us on GitHub with the technical details.',
    remaining: (names: string) => `The phone did not let us remove: ${names}. Remove them in Settings or factory reset the phone.`,
    types: {
      CLONE: 'Cloned apps',
      MANAGED: 'Work profile',
      PRIVATE: 'Private space',
      GUEST: 'Guest',
      SECONDARY: 'Another user',
      other: 'Extra user',
    },
  },
  done: {
    title: 'All done',
    lead: 'AbueloOS is installed and owns the phone. Look at its screen: it should show the AbueloOS home screen.',
    demoTitle: 'End of the demo',
    demoLead: 'Nothing was installed: no phone was connected. What follows is what you would see after a real install.',
    ownerNotConfirmed:
      'The install finished, but it could not be confirmed that AbueloOS owns the phone. Repeat the install before handing it over.',
    homeNotConfirmed:
      'Android does not have AbueloOS as the home screen yet. AbueloOS sets itself on start-up. If it does not appear, press the home button of the phone.',
    warnStepsIntro: 'These steps finished with a warning. They do not stop the phone from being used:',
    repeat: 'Repeat the install',
    beforeTitle: 'Before handing it over',
    beforeItems: [
      'Open the FAMILIA screen: hold the right part of the dark clock strip for 4 seconds. Tap "Abrir Ajustes de Android (wifi, cuentas)".',
      'Connect the Wi-Fi of their home.',
      'Remove the SIM card PIN, in those same Settings. Otherwise, every time the phone restarts it stays locked until someone types the PIN.',
      'When you finish, press the home button of the phone and tap the box "TU FAMILIA ESTÁ CON EL MÓVIL". That protects it again.',
    ],
    beforeNote: 'These steps come from the AbueloOS manual and we have not tested them yet.',
    undoTitle: 'How to undo it',
    undoItems: [
      'Without erasing the phone: open the FAMILIA screen, tap "Quitar la protección (liberar Device Owner)", type LIBERAR and tap "Quitar la protección". After that you can uninstall AbueloOS like any app.',
      'If that does not work: factory reset the phone from recovery mode, because AbueloOS blocks doing it from Settings. Everything is erased again. To learn how to get in, search for "recovery mode" and the name of your model.',
    ],
    familyTitle: 'The family app',
    familyBody:
      'AbueloOS Familia is an app for your own phone, iPhone or Android. It lets you see how their phone is doing and change things remotely. This page does not install it: it is set up separately, and the manual explains how.',
    familyLink: 'Read the AbueloOS manual',
    compatTitle: 'Did it work on your phone?',
    compatBody:
      'Tell us, so we can build a public list of compatible phones. Copy the report, open GitHub and paste it into a new issue. There is no form of its own for this yet: use the one GitHub offers and paste the report into the text. It does not carry the serial number.',
    compatCopy: 'Copy the report',
    compatCopied: 'Report copied',
    compatButton: 'Open GitHub',
    compatAccountNote: 'A GitHub account is needed.',
    compatPreview: 'See what the report contains',
    compatDemo: 'This is a demo: there is no phone to report.',
    codeLine: 'To change the AbueloOS code, see the repository and freevibe.',
    repoLink: 'AbueloOS repository',
    freevibeLink: 'freevibe',
    another: 'Install on another phone',
  },
  report: {
    title: (manufacturer, model, release) => `Works on ${manufacturer} ${model} (Android ${release})`,
    manufacturer: 'Brand',
    model: 'Model',
    android: 'Android',
    apiLevel: 'API',
    ownerConfirmed: 'Device owner confirmed',
    homeConfirmed: 'Home screen confirmed',
    yes: 'yes',
    no: 'no',
    stepsHeading: 'Result of each step',
    footer: 'Report created by the AbueloOS web installer. It does not include the serial number.',
  },
  footer: {
    line: 'Free and open source (MIT). Nothing is sent to any server: everything happens between this browser and the phone.',
    repo: 'AbueloOS code on GitHub',
    issues: 'Report a problem',
  },
}
