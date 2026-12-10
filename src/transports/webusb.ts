/// <reference types="w3c-web-usb" />
import { Adb, AdbDaemonTransport, AdbPublicKeyAuthenticator, AdbSignatureAuthenticator } from '@yume-chan/adb'
import type { AdbAuthenticator, AdbCredentialStore, AdbDaemonConnection } from '@yume-chan/adb'
import AdbWebCredentialStore from '@yume-chan/adb-credential-web'
import { AdbDaemonWebUsbDevice, AdbDaemonWebUsbDeviceManager } from '@yume-chan/adb-daemon-webusb'
import { InstallerError } from '../core/types'
import type { ConnectErrorCode, DeviceSession } from '../core/types'
import { asInstallerError, errorMessage, withTimeout } from './errors'
import { AdbDeviceSession } from './session'

/** How long the phone may take to answer "Allow USB debugging?" before the attempt is given up. */
export const AUTHORIZATION_TIMEOUT_MS = 60_000
/** Label stored with this browser's ADB key (kept in IndexedDB by the credential store). */
const CREDENTIAL_NAME = 'AbueloOS instalador web'

/** The parts of the WebUSB device and manager this module uses (the library's classes fit as they are). */
export interface UsbPhone {
  readonly serial: string
  connect(): Promise<AdbDaemonConnection>
  readonly raw: { close(): Promise<void> }
}

export interface UsbPhoneChooser {
  requestDevice(): Promise<UsbPhone | undefined>
}

/** What connectWebUsb needs from the browser. Replaced in tests; the default is the real thing. */
export interface WebUsbEnvironment {
  /** Undefined when the browser has no WebUSB. */
  readonly chooser: UsbPhoneChooser | undefined
  readonly createCredentialStore: () => AdbCredentialStore
  readonly authorizationTimeoutMs: number
}

function browserEnvironment(): WebUsbEnvironment {
  return {
    chooser: AdbDaemonWebUsbDeviceManager.BROWSER,
    createCredentialStore: () => new AdbWebCredentialStore(CREDENTIAL_NAME),
    authorizationTimeoutMs: AUTHORIZATION_TIMEOUT_MS,
  }
}

function isDomError(error: unknown, name: string): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === name
}

export function isWebUsbSupported(): boolean {
  return AdbDaemonWebUsbDeviceManager.BROWSER !== undefined
}

/** Shows the browser's chooser. A closed chooser is `no_device_selected`. */
async function chooseDevice(chooser: UsbPhoneChooser): Promise<UsbPhone> {
  let device: UsbPhone | undefined
  try {
    device = await chooser.requestDevice()
  } catch (error) {
    throw new InstallerError('unknown', `requestDevice: ${errorMessage(error)}`)
  }
  if (!device) throw new InstallerError('no_device_selected')
  return device
}

/**
 * Opens the phone and claims its ADB interface.
 * `usb_access_denied`: the system refused to open it. Chromium rejects open() with SecurityError "Access denied."
 * for any failed open (no udev rule on Linux, no WinUSB driver on Windows, Android's USB dialog declined);
 * that is not "another program".
 * `device_busy`: the interface could not be claimed (NetworkError, or the library's DeviceBusyError).
 */
async function openDevice(device: UsbPhone): Promise<AdbDaemonConnection> {
  try {
    return await device.connect()
  } catch (error) {
    throw new InstallerError(openErrorCode(error), `open: ${errorMessage(error)}`)
  }
}

function openErrorCode(error: unknown): ConnectErrorCode {
  if (error instanceof AdbDaemonWebUsbDevice.DeviceBusyError || isDomError(error, 'NetworkError')) return 'device_busy'
  if (isDomError(error, 'SecurityError')) return 'usb_access_denied'
  return 'unknown'
}

/**
 * The public key is only offered when the phone does not know this browser yet, and that is exactly
 * when Android shows "Allow USB debugging?". So that moment tells the UI to ask the person to look at the phone.
 */
function announcingPublicKeyAuthenticator(onWaitingForAuthorization: () => void): AdbAuthenticator {
  return async function* (credentialStore, getNextRequest) {
    for await (const packet of AdbPublicKeyAuthenticator(credentialStore, getNextRequest)) {
      onWaitingForAuthorization()
      yield packet
    }
  }
}

async function closeQuietly(device: UsbPhone): Promise<void> {
  try {
    await device.raw.close()
  } catch {
    // Already closed or unplugged: nothing left to release.
  }
}

function authenticationError(error: unknown): InstallerError {
  if (error instanceof InstallerError) return error
  const lost = isDomError(error, 'NetworkError') || /closed unexpectedly|disconnected/i.test(errorMessage(error))
  return new InstallerError(lost ? 'connection_lost' : 'unknown', `handshake: ${errorMessage(error)}`)
}

async function authenticate(
  device: UsbPhone,
  connection: AdbDaemonConnection,
  environment: WebUsbEnvironment,
  onWaitingForAuthorization: () => void,
): Promise<AdbDaemonTransport> {
  const handshake = AdbDaemonTransport.authenticate({
    serial: device.serial,
    connection,
    credentialStore: environment.createCredentialStore(),
    authenticators: [AdbSignatureAuthenticator, announcingPublicKeyAuthenticator(onWaitingForAuthorization)],
  })
  try {
    // adbd never answers a refused or ignored prompt, so a timeout is the only way to notice.
    return await withTimeout(
      handshake,
      environment.authorizationTimeoutMs,
      () => new InstallerError('unauthorized', 'the phone did not accept "Allow USB debugging?" in time'),
    )
  } catch (error) {
    // Releasing the USB interface ends the handshake on THIS side only. The phone keeps its prompt on screen, and
    // an "Allow" tapped after this point makes adbd queue an answer nobody reads, which the next attempt can pick
    // up as if it were its own. Only unplugging the cable clears that, so that is what the page asks for first.
    await closeQuietly(device)
    throw authenticationError(error)
  }
}

/**
 * Opens the browser's device chooser and connects to the chosen phone over WebUSB.
 * Rejects with an InstallerError: unsupported_browser, no_device_selected, device_busy, usb_access_denied,
 * unauthorized, connection_lost or unknown.
 *
 * @param onWaitingForAuthorization called when the phone is showing "Allow USB debugging?".
 * @param environment only for tests; defaults to the browser's WebUSB and an IndexedDB key store.
 */
export async function connectWebUsb(
  onWaitingForAuthorization?: () => void,
  environment: WebUsbEnvironment = browserEnvironment(),
): Promise<DeviceSession> {
  if (!environment.chooser) throw new InstallerError('unsupported_browser')

  const device = await chooseDevice(environment.chooser)
  const connection = await openDevice(device)
  const transport = await authenticate(device, connection, environment, onWaitingForAuthorization ?? (() => undefined))
  try {
    return new AdbDeviceSession(new Adb(transport))
  } catch (error) {
    await closeQuietly(device)
    throw asInstallerError(error, 'unknown')
  }
}
