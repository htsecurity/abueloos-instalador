import { connect } from 'node:net'
import type { Socket } from 'node:net'
import { Adb, AdbDaemonTransport } from '@yume-chan/adb'
import { createByteSource, NO_CREDENTIALS, packetConnection } from '../../src/transports/packet-connection'
import type { ByteDuplex } from '../../src/transports/packet-connection'
import { AdbDeviceSession } from '../../src/transports/session'

function openSocket(host: string, port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port, noDelay: true })
    socket.once('connect', () => resolve(socket))
    socket.once('error', reject)
  })
}

function socketDuplex(socket: Socket): ByteDuplex {
  const source = createByteSource()
  socket.on('data', (chunk: Buffer) => source.push(new Uint8Array(chunk)))
  socket.on('end', () => source.end())
  socket.on('close', () => source.end())
  socket.on('error', () => source.end())
  return {
    readable: source.readable,
    // The write callback fires once the bytes are handed to the kernel, so the caller may reuse the buffer.
    write: (chunk) =>
      new Promise<void>((resolve, reject) => {
        socket.write(chunk, (error) => (error ? reject(error) : resolve()))
      }),
    close: () => {
      socket.destroy()
    },
  }
}

/** Node only (tests): talks straight to an adbd TCP port, e.g. an emulator's 127.0.0.1:5581. */
export async function connectTcp(host: string, port: number, serial: string): Promise<AdbDeviceSession> {
  const socket = await openSocket(host, port)
  try {
    const transport = await AdbDaemonTransport.authenticate({
      serial,
      connection: packetConnection(socketDuplex(socket)),
      credentialStore: NO_CREDENTIALS,
    })
    return new AdbDeviceSession(new Adb(transport))
  } catch (error) {
    socket.destroy()
    throw error
  }
}
