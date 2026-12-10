import { AdbPacket, AdbPacketSerializeStream } from '@yume-chan/adb'
import type { AdbDaemonConnection, AdbPrivateKey } from '@yume-chan/adb'
import type { AdbCredentialStore } from '@yume-chan/adb'
import { MaybeConsumable, pipeFrom, ReadableStream, StructDeserializeStream } from '@yume-chan/stream-extra'

/** A raw byte pipe to an adbd (TCP socket, WebSocket...). */
export interface ByteDuplex {
  readonly readable: ReadableStream<Uint8Array>
  /** Must not keep a reference to `chunk` after the promise settles: the caller reuses the buffer. */
  write(chunk: Uint8Array): Promise<void>
  close(): void | Promise<void>
}

/** A readable byte stream fed from event callbacks (socket `data` / WebSocket `message`). */
export interface ByteSource {
  readonly readable: ReadableStream<Uint8Array>
  push(chunk: Uint8Array): void
  /** Safe to call more than once, and after the reader has cancelled. */
  end(): void
}

export function createByteSource(): ByteSource {
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined
  let ended = false
  const readable = new ReadableStream<Uint8Array>({
    start(streamController) {
      controller = streamController
    },
    cancel() {
      ended = true
    },
  })
  return {
    readable,
    push(chunk) {
      if (!ended) controller?.enqueue(chunk)
    },
    end() {
      if (ended) return
      ended = true
      controller?.close()
    },
  }
}

/** Frames a byte pipe into ADB packets (24-byte header + payload), the way adbd speaks over TCP. */
export function packetConnection(bytes: ByteDuplex): AdbDaemonConnection {
  return {
    readable: bytes.readable.pipeThrough(new StructDeserializeStream(AdbPacket)),
    writable: pipeFrom(
      new MaybeConsumable.WritableStream<Uint8Array>({
        write: (chunk) => bytes.write(chunk),
        close: () => bytes.close(),
        abort: () => bytes.close(),
      }),
      new AdbPacketSerializeStream(),
    ),
  }
}

/**
 * For adbd that does not ask for authentication (emulators, `ro.adb.secure=0`). It holds no key on purpose:
 * if such a device ever does ask, connecting fails instead of creating and offering a key.
 */
export const NO_CREDENTIALS: AdbCredentialStore = {
  generateKey(): AdbPrivateKey {
    throw new Error('this connection has no ADB key: the device must not require authorization')
  },
  iterateKeys(): AdbPrivateKey[] {
    return []
  },
}
