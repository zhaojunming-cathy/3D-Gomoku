import http from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { play, validTurn } from './opponent.mjs'
const env = fileURLToPath(new URL('.env.local', import.meta.url))
if (existsSync(env)) process.loadEnvFile(env)
const key = process.env.DEEPSEEK_API_KEY
const gameFile = new URL('../dist/弈境.html', import.meta.url)
const port = Number(process.env.YIJING_PORT) || 47319
let busy = false,
  next = 0
const host = '127.0.0.1:' + port
const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src data:; img-src data:; connect-src 'self'; worker-src blob:; frame-ancestors 'none'",
  )
  const send = (code, data) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  if (req.headers.host !== host) return send(403, {})
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(readFileSync(gameFile))
    return
  }
  if (req.method === 'GET' && req.url === '/api/status')
    return send(200, { enabled: !!key, game: 'yijing' })
  if (req.method === 'GET' && req.url === '/favicon.ico') {
    res.writeHead(204)
    res.end()
    return
  }
  if (req.method !== 'POST' || req.url !== '/api/move') return send(404, {})
  if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
    return send(403, {})
  if (!key) return send(503, {})
  let input = ''
  try {
    for await (const piece of req) {
      input += piece
      if (input.length > 2048) return send(413, {})
    }
    const body = JSON.parse(input)
    if (!body || !validTurn(body)) return send(400, {})
    if (busy || Date.now() < next) return send(429, { reason: 'busy' })
    busy = true
    next = Date.now() + 1100
    try {
      send(200, await play(body, key))
    } catch (err) {
      const reason =
        err.name === 'TimeoutError'
          ? 'timeout'
          : ['auth', 'balance', 'busy', 'invalid'].includes(err.reason)
            ? err.reason
            : 'unavailable'
      send(502, { reason })
    } finally {
      busy = false
    }
  } catch {
    send(400, {})
  }
})
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? '该端口已在使用，请检查已打开的弈境服务。' : '服务未能启动。')
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  console.log('弈境已就绪  http://' + host + '  ·  按 Control+C 停止')
  if (process.argv.includes('--open') && process.platform === 'darwin')
    spawn('open', ['http://' + host], { stdio: 'ignore' })
})
