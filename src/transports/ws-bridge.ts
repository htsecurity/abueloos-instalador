import { Adb, AdbDaemonTransport } from '@yume-chan/adb'
import { InstallerError } from '../core/types'
import type { DeviceSession } from '../core/types'
import { asInstallerError, errorMessage } from './errors'
import { createByteSource, NO_CREDENTIALS, packetConnection } from './packet-connection'
import type { ByteDuplex } from './packet-connection'
import { AdbDeviceSession } from './session'

/** The part of the browser's WebSocket this module uses (the `ws` package for Node fits too). */
export interface WebSocketLike {
  binaryType: string
  send(data: Uint8Array<ArrayBuffer>): void
  close(): void
  addEventListener(type: 'open' | 'close' | 'error', listener: () => void): void
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void
}

export interface DevBridgeOptions {
  /** Defaults to the browser's WebSocket. Tests pass one that can set an Origin header. */
  readonly createWebSocket?: (url: string) => WebSocketLike
}

const FALLBACK_SERIAL = 'dev-bridge'

function toBytes(data: unknown): Uint8Array | null {
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  return null
}

/** Resolves once the socket is open, with a byte pipe over it. */
function openByteDuplex(socket: WebSocketLike, url: string): Promise<ByteDuplex> {
  socket.binaryType = 'arraybuffer'
  const source = createByteSource()
  return new Promise<ByteDuplex>((resolve, reject) => {
    // Rejecting after the promise resolved is a no-op, so one handler serves both phases.
    const unreachable = (): void => reject(new InstallerError('connection_lost', `could not reach the dev bridge at ${url}`))
    socket.addEventListener('message', (event) => {
      const bytes = toBytes(event.data)
      if (bytes) source.push(bytes)
    })
    socket.addEventListener('close', () => {
      unreachable()
      source.end()
    })
    socket.addEventListener('error', unreachable)
    socket.addEventListener('open', () => {
      resolve({
        readable: source.readable,
        // Copy: the packet serializer reuses its header buffer as soon as this returns.
        write: (chunk) => Promise.resolve(socket.send(chunk.slice())),
        close: () => socket.close(),
      })
    })
  })
}

/**
 * DEV ONLY. Connects to an emulator's adbd through tools/dev/ws-bridge.mjs, which pipes a WebSocket to
 * the emulator's TCP port. Lets the real UI run against an emulator, where WebUSB has nothing to talk to.
 */
export async function connectDevBridge(wsUrl: string, options: DevBridgeOptions = {}): Promise<DeviceSession> {
  const createWebSocket = options.createWebSocket ?? ((url: string): WebSocketLike => new WebSocket(url))
  let socket: WebSocketLike
  try {
    socket = createWebSocket(wsUrl)
  } catch (error) {
    throw new InstallerError('connection_lost', `${wsUrl}: ${errorMessage(error)}`)
  }
  const bytes = await openByteDuplex(socket, wsUrl)

  try {
    const transport = await AdbDaemonTransport.authenticate({
      serial: FALLBACK_SERIAL,
      connection: packetConnection(bytes),
      credentialStore: NO_CREDENTIALS,
    })
    const adb = new Adb(transport)
    const serial = (await adb.getProp('ro.serialno')).trim() || FALLBACK_SERIAL
    return new AdbDeviceSession(adb, serial)
  } catch (error) {
    socket.close()
    throw asInstallerError(error, 'connection_lost')
  }
}
