import { generateKeyPairSync } from 'node:crypto'
import { AdbAuthType, AdbCommand } from '@yume-chan/adb'
import type { AdbCredentialStore, AdbDaemonConnection, AdbPacketData, AdbPacketInit, AdbPrivateKey } from '@yume-chan/adb'
import { Consumable, ReadableStream } from '@yume-chan/stream-extra'
import type { UsbPhone } from '../../src/transports/webusb'

/** What the pretend phone does once the browser offers its public key ("Allow USB debugging?"). */
export type PromptAnswer = 'allow' | 'ignore' | 'unplug'

export interface FakeUsbPhone {
  readonly phone: UsbPhone
  /** Packets the host sent, as `command:arg0`. */
  readonly received: string[]
  readonly closed: () => boolean
}

const BANNER = 'device::ro.product.name=fake;ro.product.model=Fake Phone;ro.product.device=fake;features=shell_v2,cmd'
const TOKEN = new Uint8Array(20).fill(7)
const text = (value: string): Uint8Array => new TextEncoder().encode(value)

/** A phone that speaks just enough of the adbd handshake: asks for a signature, never trusts it, then prompts. */
export function fakeUsbPhone(answer: PromptAnswer, serial = 'FAKEUSB1'): FakeUsbPhone {
  const received: string[] = []
  let closed = false
  let toHost: ReadableStreamDefaultController<AdbPacketData> | undefined

  const hangUp = (): void => {
    if (closed) return
    closed = true
    toHost?.close()
  }
  const send = (command: number, arg0: number, payload: Uint8Array): void => {
    if (!closed) toHost?.enqueue({ command, arg0, arg1: 0, payload })
  }
  const onPacket = (packet: AdbPacketInit): void => {
    received.push(`${packet.command.toString(16)}:${packet.arg0.toString()}`)
    if (packet.command === AdbCommand.Connect) return send(AdbCommand.Auth, AdbAuthType.Token, TOKEN)
    if (packet.command !== AdbCommand.Auth) return
    if (packet.arg0 === AdbAuthType.Signature) return send(AdbCommand.Auth, AdbAuthType.Token, TOKEN)
    if (answer === 'allow') return send(AdbCommand.Connect, 0x01000001, text(BANNER))
    if (answer === 'unplug') return hangUp()
  }

  const connection: AdbDaemonConnection = {
    readable: new ReadableStream<AdbPacketData>({
      start(controller) {
        toHost = controller
      },
    }),
    writable: new Consumable.WritableStream<AdbPacketInit>({ write: onPacket }),
  }
  const phone: UsbPhone = {
    serial,
    connect: () => Promise.resolve(connection),
    raw: {
      close: () => {
        hangUp()
        return Promise.resolve()
      },
    },
  }
  return { phone, received, closed: () => closed }
}

/** Keeps a throwaway RSA key in memory (the browser store uses IndexedDB, which Node does not have). */
export function memoryCredentialStore(preloaded: boolean): AdbCredentialStore & { readonly generated: () => number } {
  const newKey = (): AdbPrivateKey => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicExponent: 65537 })
    return { buffer: new Uint8Array(privateKey.export({ type: 'pkcs8', format: 'der' })), name: 'test@vitest' }
  }
  const keys: AdbPrivateKey[] = preloaded ? [newKey()] : []
  let generated = 0
  return {
    generateKey: () => {
      generated += 1
      const key = newKey()
      keys.push(key)
      return key
    },
    iterateKeys: () => [...keys],
    generated: () => generated,
  }
}
