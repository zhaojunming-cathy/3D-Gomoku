import http from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { play, validTurn } from './opponent.mjs'
import { roomOrigin } from '../src/room-config.ts'
const env = fileURLToPath(new URL('.env.local', import.meta.url))
if (existsSync(env)) process.loadEnvFile(env)
const key = process.env.DEEPSEEK_API_KEY?.trim()
// These controls and the endpoint are absent from both static distributions.
const rival =
  '<button id="optionalAI" data-name="DeepSeek" data-endpoint="/api/move" data-i="stars"><span><b>顶级 AI 高手</b> · DeepSeek<small>仅本机 · 发送棋谱，按 API 用量计费</small></span></button>'
const toggle =
  '<label id="onlineSwitch" hidden>本局使用联网高手<input type="checkbox" id="llm" /></label>'
const webRoot = new URL('../dist/web/', import.meta.url)
const gameFile = new URL('index.html', webRoot)
const mime = {
  js: 'text/javascript; charset=utf-8',
  webp: 'image/webp',
  yj: 'application/octet-stream',
  mp3: 'audio/mpeg',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
}
const scripts = new Map()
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
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; media-src 'self' data:; img-src 'self' data:; connect-src 'self' " +
      roomOrigin +
      "; manifest-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'",
  )
  const send = (code, data) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  if (req.headers.host !== host) return send(403, {})
  const compressed = /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  if (req.method === 'GET' && /^\/(?:index\.html)?(?:\?.*)?$/.test(req.url)) {
    const html = readFileSync(gameFile, 'utf8')
      .replace('<!--LOCAL_RIVAL-->', key ? rival : '')
      .replace('<!--LOCAL_TOGGLE-->', key ? toggle : '')
    if (compressed) res.setHeader('Content-Encoding', 'gzip')
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Vary: 'Accept-Encoding' })
    res.end(compressed ? gzipSync(html, { level: 4 }) : html)
    return
  }
  const pwa =
    /^\/(?:sw\.js|pwa\/(?:manifest\.webmanifest|(?:favicon-32|apple-touch-icon|icon-192|icon-512|icon-maskable-512)\.png))$/.exec(
      req.url,
    )
  if (req.method === 'GET' && pwa) {
    const path = new URL(req.url.slice(1), webRoot)
    if (!existsSync(path)) return send(404, {})
    res.writeHead(200, { 'Content-Type': mime[req.url.split('.').at(-1)] })
    res.end(readFileSync(path))
    return
  }
  const file = /^\/res\/([a-z0-9]+-(?:[a-f0-9]{12}|[A-Z0-9]{8}))\.(webp|mp3|js|yj)$/.exec(req.url)
  if (req.method === 'GET' && file) {
    const path = new URL(req.url.slice(1), webRoot)
    if (!existsSync(path)) return send(404, {})
    let data
    if (file[2] === 'js' && compressed) {
      res.setHeader('Content-Encoding', 'gzip')
      if (!scripts.has(file[1])) {
        if (scripts.size >= 9) scripts.clear()
        scripts.set(file[1], gzipSync(readFileSync(path), { level: 5 }))
      }
      data = scripts.get(file[1])
    } else data = readFileSync(path)
    res.writeHead(200, {
      'Content-Type': mime[file[2]],
      'Cache-Control': 'public, max-age=31536000, immutable',
      Vary: 'Accept-Encoding',
      'Content-Length': data.length,
    })
    res.end(data)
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
      const ac = new AbortController()
      res.once('close', () => ac.abort())
      const reply = await play(body, key, fetch, ac.signal)
      if (!res.destroyed) send(200, reply)
    } catch (err) {
      if (res.destroyed) return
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
