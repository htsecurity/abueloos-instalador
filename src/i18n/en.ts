import { OFFICIAL_APK } from '../core/official-build'
import type { DeviceOwnerFailureReason } from '../core/types'
import { isCount } from './es'
import type { Dictionary, ErrorCopy } from './es'

const plugCableHint = 'If it asks "Allow USB debugging?", tap "Allow" only if you recognize this computer. You can leave "Always allow" unchecked.'

const ownerFailedTitle = 'AbueloOS could not be made the owner of the phone'
const ownerFailedState = 'The app is installed, but the phone is not protected yet.'
const reportWithDetails = 'report it on GitHub with the "Technical details" below'

/** Why Android refused to make AbueloOS the device owner. One explanation per cause: the fix is different each time. */
const deviceOwnerReasons: Record<DeviceOwnerFailureReason, ErrorCopy> = {
  has_accounts: {
    title: ownerFailedTitle,
    body: `The phone says it still has an account, and Android only allows this on a phone with none. ${ownerFailedState}`,
    tips: [
      'The app is already installed. Open it without full protection and keep your accounts.',
    ],
  },
  extra_users: {
    title: ownerFailedTitle,
    body: `The phone says it has more than one user, and Android only allows this with one. ${ownerFailedState}`,
    tips: [
      'You can use simple mode with all profiles intact. Keep the users if you want to keep their data.',
    ],
  },
  already_has_owner: {
    title: ownerFailedTitle,
    body: 'The phone says it already has an owner. This is common on company phones or phones that had a management app. The app is installed, but AbueloOS is not the owner.',
    tips: [
      'Do not remove the device manager to install this app.',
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
      'On Xiaomi, look for “Install via USB” and “USB debugging (Security settings)” in Developer options. You can keep your account in simple mode.',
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

const phoneToPhoneNote = 'Open this page on the computer you will connect the phone to.'

/** The phone answered in a way the installer cannot read. Removing things or resetting again changes nothing. */
const unreadableFix =
  'The phone answered in a way the installer does not understand. Press "Check again". If it stays the same, do not reset it again: that will not fix it. Tell us through "Report a problem", below, with the brand, model and Android version shown above.'

export const en: Dictionary = {
  meta: {
    title: `AbueloOS ${OFFICIAL_APK.versionName} installer`,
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
  modes: {
    protectionOnly: 'Full protection is unavailable',
    keepInstead: 'Return to “Keep my data”',
    keepUpdate: 'Return to “Update and keep my data”',
    canKeep: 'You can continue without removing accounts or profiles. Going back only changes the selected option.',
    updateConfirm: 'I checked the phone and want to update the app and keep my data.',
    managedConfirm: 'I checked the phone and want to update the app, keeping my data and protection.',
    updateBody: 'The installed app will be updated. Your data, accounts and profiles stay in place. An incompatible update stops without uninstalling the app.',
    title: 'How would you like to install AbueloOS?',
    preserve: 'Keep my data',
    update: 'Update and keep my data',
    simpleBody: 'Only the app is installed. Accounts and profiles stay in place. You can choose AbueloOS as your home screen later without locking down the phone.',
    provision: 'Enable full protection',
    protectedBody: 'AbueloOS will manage the phone and change the home screen, dialer, permissions and settings. This requires one user and no accounts. Release the phone in FAMILIA to turn protection off.',
    confirm: 'I checked the phone and want to install only the app.',
    installButton: 'Install and keep data',
    updateButton: 'Update and keep data',
    installed: 'AbueloOS is installed',
    updated: 'AbueloOS has been updated',
    finished: 'Android confirmed the installation. The installer kept your accounts and profiles.',
    stillManaged: 'Protection is still active',
    managedNext: 'AbueloOS is still the device owner. Check the home buttons and upcoming reminders.',
    standard: 'Simple mode, without lockdown',
    standardNext: 'The phone keeps its settings. You can leave AbueloOS and use other apps. Some features require additional permissions.',
    next: 'Get started',
    instructions: [
      'Open AbueloOS from your apps.',
      'To show its buttons when you press Home, go to Settings › Apps › Default apps › Home app and choose AbueloOS.',
      'Review phone, camera, microphone, notification and alarm permissions before relying on calls or reminders.',
    ],
    disconnect: 'You can unplug the cable and turn off USB debugging.',
  },
  start: {
    tag: `Open source · ${OFFICIAL_APK.versionName}`,
    title: "Install AbueloOS on your grandparents' phone",
    lead: 'Install or update AbueloOS over USB. The app defaults to Spanish. If the phone is set to Italian, the app opens in Italian.',
    trialNote: 'Tested on Android emulators. This installer does not create a backup. Save a copy of important files first.',
    warningTitle: 'Keep your data',
    warningItems: [
      'Keep your photos, contacts, accounts and apps. No factory reset is needed.',
      'Updates need the same signature and a version at least as recent as the installed app.',
      'Keep the default option to preserve your data. Full protection is optional.',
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
    lead: 'Keep your accounts and profiles. Tick these three steps as you complete them.',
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
            'On Xiaomi, look for “Install via USB” and “USB debugging (Security settings)” in Developer options. You can keep your account in simple mode.',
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
    continueHint: 'Tick the three steps to continue.',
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
      'Check that this is your computer and tap "Allow". You can leave "Always allow" unchecked. If a minute passes, reconnect the cable.',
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
    lead: 'Check the make and model of the phone before you install AbueloOS.',
    compareHint:
      'The phone may report its brand and model as a code (for example SM-A125F) instead of the name on the box. If in doubt, compare the model with the one shown in the phone\'s Settings: it is usually under "About phone".',
    fields: {
      manufacturer: 'Brand',
      model: 'Model',
      android: 'Android version',
      serial: 'Serial (last characters)',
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
            ? 'You can install just the app and keep your accounts.'
            : unreadableFix,
      },
      other_device_owner: {
        title: () => 'This phone already has another owner',
        fix: (value) =>
          `Another app (${value}) manages this phone. Contact its administrator before continuing.`,
      },
      extra_users: {
        title: (value) =>
          isCount(value) ? `This phone has ${value} users` : 'Could not tell how many users this phone has',
        fix: (value) =>
          isCount(value)
            ? 'You can install just the app and keep all profiles and their data.'
            : unreadableFix,
      },
      already_provisioned: {
        title: () => 'AbueloOS already owns this phone',
        fix: () =>
          'Only the app will be updated. Protection stays active. Android rejects incompatible signatures without uninstalling the current version.',
      },
      low_battery: {
        title: (value) => `The phone is low on battery (${value}%)`,
        fix: () => 'If you can, let it charge for a while first. If it turns off halfway, the install has to be repeated.',
      },
    },
    confirm: 'I checked the phone and want AbueloOS to manage it with full protection.',
    install: 'Install AbueloOS',
    confirmHint: 'Tick the box to be able to install.',
    blockedHint: 'Resolve the issues listed above before continuing.',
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
        'When the phone asks again, tap "Allow" only if you recognize this computer. You can leave "Always allow" unchecked. You have about a minute.',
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
      title: 'The installation file is damaged or has changed',
      body: 'The integrity check failed before the file was sent to the phone.',
      tips: [
        'Reload the page to download the current installer.',
        'If the error persists, stop and let us know on GitHub.',
      ],
    },
    apk_unofficial_build: {
      title: 'This edition could not be verified',
      body: `The manifest does not match the open source release of AbueloOS ${OFFICIAL_APK.versionName}. No app was sent to the phone.`,
      tips: [
        'Reopen the official installer page.',
        'If the problem persists, let us know on GitHub.',
      ],
    },
    apk_install_failed: {
      title: 'The phone did not accept AbueloOS',
      body: 'The phone rejected the installation of the app, or did not finish it in time.',
      tips: [
        'Unlock the phone and see if there is a question on the screen. Only accept a prompt to install AbueloOS.',
        'On Xiaomi, look for “Install via USB” and “USB debugging (Security settings)” in Developer options. You can keep your account in simple mode.',
        'Check that the phone has free space left.',
      ],
    },
    apk_incompatible_existing: {
      title: 'Android kept the installed version',
      body: 'The signature differs or the phone already has a newer version. Android stopped the update.',
      tips: [
        'Keep the app and its data. Do not uninstall it.',
        'Get the same edition with a matching signature and a version at least as recent as the installed app.',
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
    title: 'Delete profiles and their data',
    listedLead: 'Besides the main user, the phone has:',
    hiddenLead:
      'The phone does not say which one it is. On Realme, Oppo, OnePlus and Xiaomi it is usually "Clone apps" or "Second space", which create a hidden user. We can look for it and remove it.',
    warning: 'Deleting a profile permanently removes its files, apps and data. The installer does not create a backup.',
    confirmRemoval: 'I understand that I will lose this data and want to delete the extra profiles.',
    remove: 'Delete these users',
    removeHidden: 'Find and delete the hidden profile and its data',
    named: (label: string, name: string) => `${label} ("${name}")`,
    removing: 'Removing users from the phone',
    removed: (count: number) => (count === 1 ? '1 user was removed.' : `${count.toString()} users were removed.`),
    hiddenNotFound:
      'No hidden user was found. Try the steps under "What you can try" and tell us on GitHub with the technical details.',
    remaining: (names: string) => `These users remain: ${names}. You can choose simple mode.`,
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
      'We could not confirm the home screen. Press Home. If Android asks, select AbueloOS and choose “Always” to make it your default home screen.',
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
      'If the phone cannot be released, keep your data and ask for help before making further changes.',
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
    afterRestart: 'Does AbueloOS open after restarting? (yes, no or untested)',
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
