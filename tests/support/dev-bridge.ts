import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
import type { WebSocketLike } from '../../src/transports/ws-bridge'

const BRIDGE_SCRIPT = fileURLToPath(new URL('../../tools/dev/ws-bridge.mjs', import.meta.url))
const START_TIMEOUT_MS = 10_000

export interface RunningBridge {
  readonly url: string
  stop(): Promise<void>
}

/** Starts tools/dev/ws-bridge.mjs and resolves once it is listening. Always stop() it. */
export function startBridge(wsPort: number, adbdPort: number): Promise<RunningBridge> {
  const child: ChildProcess = spawn(process.execPath, [BRIDGE_SCRIPT, wsPort.toString(), adbdPort.toString()], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const stop = (): Promise<void> =>
    new Promise((resolve) => {
      if (child.exitCode !== null) return resolve()
      child.once('exit', () => resolve())
      child.kill('SIGTERM')
    })

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      void stop()
      reject(new Error('ws-bridge did not start'))
    }, START_TIMEOUT_MS)
    child.stdout?.on('data', (chunk: Buffer) => {
      if (!chunk.toString().includes('listening')) return
      clearTimeout(timer)
      resolve({ url: `ws://127.0.0.1:${wsPort.toString()}`, stop })
    })
    child.once('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`ws-bridge exited with code ${String(code)}`))
    })
  })
}

/** A WebSocket factory for connectDevBridge that sends the given Origin, like a page on that origin would. */
export function webSocketWithOrigin(origin: string | undefined): (url: string) => WebSocketLike {
  return (url) => new WebSocket(url, origin === undefined ? {} : { origin })
}
