// Development aid: a still of one element of a running page (the dev server), for a scene's fallback where there is no
// 3D. Headless Edge opens the page, declines the cookies, brings the element into view, waits for its 3D to settle and
// saves what is on screen inside the element's box as WebP. (No ffmpeg needed: Edge encodes the WebP itself.)
//
//   node scripts/still-record.mjs <url> <selector> <out.webp> [--size 1440x900] [--dpr 1.5] [--wait 4000] [--quality 82]
//                                  [--hide <selector>]   (hidden before the still: words laid over the box by the page)
//
// GPU=1 draws on the machine's graphics card; default is SwiftShader (slower, the same picture).
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const [url, selector, out] = args
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? def : args[i + 1]
}
const [width, height] = opt('size', '1440x900').split('x').map(Number)
const dpr = Number(opt('dpr', 1.5))
const wait = Number(opt('wait', 4000))
const quality = Number(opt('quality', 82))
const hide = opt('hide', '')
if (!url || !selector || !out) {
  console.error('usage: node scripts/still-record.mjs <url> <selector> <out.webp> [--size WxH] [--dpr N] [--wait ms] [--quality N]')
  process.exit(2)
}

const port = 9300 + Math.floor(Math.random() * 500)
const profile = mkdtempSync(join(tmpdir(), 'edge-still-'))
const edge = spawn(
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    ...(process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--mute-audio',
    '--no-first-run',
    `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let ws
function shutdown() {
  try {
    ws?.close()
  } catch {}
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' })
  else edge.kill('SIGKILL')
}

async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const page = list.find((t) => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {}
    await sleep(250)
  }
  throw new Error('Edge did not start')
}

try {
  ws = new WebSocket(await target())
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data)
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg)
      pending.delete(msg.id)
    }
  }
  const send = (method, params = {}) =>
    new Promise((res) => {
      const n = ++id
      pending.set(n, res)
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false })
  await send('Page.navigate', { url })
  // (the page is ready once the element is there and the loading screen has gone)
  let found = false
  for (let i = 0; i < 120 && !found; i++) {
    await sleep(500)
    found = await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)
  }
  if (!found) throw new Error(`${selector} never appeared on ${url}`)
  // (and the loading screen gone: the root is no longer opening, and its element is out of the page)
  for (let i = 0; i < 120; i++) {
    const open = await evaluate(`document.documentElement.classList.contains('is-opening') || Boolean(document.getElementById('opener'))`)
    if (!open) break
    await sleep(500)
  }
  await sleep(1500)
  await evaluate(`[...document.querySelectorAll('button')].find((b) => /^decline$/i.test(b.textContent.trim()))?.click()`)
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'center' })`)
  if (hide) await evaluate(`document.querySelectorAll(${JSON.stringify(hide)}).forEach((el) => (el.style.visibility = 'hidden'))`)
  await sleep(wait)
  if (process.env.DEBUG) console.log(await evaluate(`JSON.stringify({ y: scrollY, opening: document.documentElement.className, opener: Boolean(document.getElementById('opener')), top: document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().top })`))
  const rect = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height } })()`)
  // (the clip is in the page's coordinates, not the screen's)
  const shot = await send('Page.captureScreenshot', { format: 'webp', quality, clip: { ...rect, scale: 1 } })
  if (!shot.result?.data) throw new Error('no screenshot: ' + JSON.stringify(shot.error ?? shot).slice(0, 300))
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log(`${out}: ${Math.round(rect.width * dpr)}x${Math.round(rect.height * dpr)}`)
} catch (e) {
  console.error(e)
  process.exitCode = 1
} finally {
  shutdown()
}
