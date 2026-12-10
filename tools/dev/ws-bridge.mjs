#!/usr/bin/env node
/**
 * DEV ONLY: WebSocket -> TCP bridge to an emulator's adbd, so the real web UI can drive an emulator
 * (WebUSB cannot reach one). Raw adbd bytes travel in binary frames, both ways.
 *
 * Usage:  node tools/dev/ws-bridge.mjs [wsPort=8581] [adbdPort=5581]
 *         then, in the page:  connectDevBridge('ws://127.0.0.1:8581')
 *
 * Safety: listens on 127.0.0.1 only, always dials 127.0.0.1, and refuses every WebSocket whose Origin is
 * not http://localhost[:port] or http://127.0.0.1[:port] (a missing Origin is refused too). The emulator's
 * adbd asks for no authorization, so whoever reaches this port gets a shell on the emulator.
 * Stop it with Ctrl+C when you are done.
 */
import { createConnection } from 'node:net'
import process from 'node:process'
import { WebSocketServer } from 'ws'

const LOOPBACK = '127.0.0.1'
const DEFAULT_WS_PORT = 8581
const DEFAULT_ADBD_PORT = 5581
const ALLOWED_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/
const UNSUPPORTED_DATA = 1003
const UPSTREAM_ERROR = 1011

function parsePort(value, fallback) {
  if (value === undefined) return fallback
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    process.stderr.write(`invalid port: ${value}\n`)
    process.exit(2)
  }
  return port
}

const wsPort = parsePort(process.argv[2], DEFAULT_WS_PORT)
const adbdPort = parsePort(process.argv[3], DEFAULT_ADBD_PORT)

const server = new WebSocketServer({
  host: LOOPBACK,
  port: wsPort,
  perMessageDeflate: false,
  verifyClient: ({ origin }) => typeof origin === 'string' && ALLOWED_ORIGIN.test(origin),
})

server.on('connection', (webSocket) => {
  const adbd = createConnection({ host: LOOPBACK, port: adbdPort, noDelay: true })
  // The page may start talking before the TCP connection is up: hold those frames.
  let queued = []

  adbd.on('connect', () => {
    for (const frame of queued) adbd.write(frame)
    queued = null
  })
  adbd.on('data', (chunk) => {
    if (webSocket.readyState === webSocket.OPEN) webSocket.send(chunk, { binary: true })
  })
  adbd.on('close', () => webSocket.close())
  adbd.on('error', (error) => {
    process.stderr.write(`adbd ${LOOPBACK}:${adbdPort}: ${error.message}\n`)
    webSocket.close(UPSTREAM_ERROR)
  })

  webSocket.on('message', (data, isBinary) => {
    if (!isBinary) {
      webSocket.close(UNSUPPORTED_DATA)
      return
    }
    if (queued) queued.push(data)
    else adbd.write(data)
  })
  webSocket.on('close', () => adbd.destroy())
  webSocket.on('error', () => adbd.destroy())
})

server.on('listening', () => {
  process.stdout.write(`ws-bridge listening on ws://${LOOPBACK}:${wsPort} -> adbd ${LOOPBACK}:${adbdPort}\n`)
})
server.on('error', (error) => {
  process.stderr.write(`ws-bridge: ${error.message}\n`)
  process.exit(1)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const client of server.clients) client.terminate()
    server.close(() => process.exit(0))
  })
}
