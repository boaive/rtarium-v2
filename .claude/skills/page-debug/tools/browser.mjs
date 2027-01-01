// One headless Edge over CDP, driven as a person would: real wheel notches, real fingers. Used by walk.mjs and by any
// one-off check of a single interaction (import { open } from this file).
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const BASE = process.env.BASE ?? 'http://localhost:5182'
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** the screens every page is checked on; `owner` is the owner's own screen */
export const LAYOUTS = {
  owner: { width: 1270, height: 713 },
  laptop: { width: 1440, height: 900 },
  wide: { width: 1920, height: 1080 },
  short: { width: 1366, height: 650 },
  phone: { width: 390, height: 844, touch: true, dpr: 2 },
  small: { width: 360, height: 640, touch: true, dpr: 2 },
  tablet: { width: 820, height: 1180, touch: true, dpr: 1.5 },
  tabletwide: { width: 1180, height: 820, touch: true, dpr: 1.5 },
}

export async function open(name, { reduced = false, consent = 'denied' } = {}) {
  const L = LAYOUTS[name]
  if (!L) throw new Error(`no layout "${name}": ${Object.keys(LAYOUTS).join(', ')}`)
  const port = 9300 + Math.floor(Math.random() * 3000)
  const profile = mkdtempSync(join(tmpdir(), 'page-debug-'))
  const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
    '--headless=new', `--remote-debugging-port=${port}`, '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
    '--hide-scrollbars', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
    `--user-data-dir=${profile}`, `--window-size=${L.width},${L.height}`, 'about:blank',
  ], { stdio: 'ignore' })
  let ws
  const close = async () => {
    try { ws?.send(JSON.stringify({ id: 1e9, method: 'Browser.close' })); await sleep(400); ws?.close() } catch {}
    spawnSync('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' })
    await sleep(200)
    try { rmSync(profile, { recursive: true, force: true }) } catch {}
  }
  let url
  for (let i = 0; i < 80 && !url; i++) {
    try { url = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl } catch {}
    if (!url) await sleep(200)
  }
  if (!url) { await close(); throw new Error('Edge did not start') }
  ws = new WebSocket(url)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  /** browser events a script asks to hear, by name (a trace's end) */
  const heard = new Map()
  const logs = []
  const note = (t) => !logs.includes(t) && logs.push(t)
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data)
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
    else if (heard.has(msg.method)) heard.get(msg.method)(msg.params)
    else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type))
      note(`[${msg.params.type}] ` + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300))
    else if (msg.method === 'Runtime.exceptionThrown') note('[exception] ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text).slice(0, 400))
    else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) note(`[http ${msg.params.response.status}] ${msg.params.response.url}`)
    else if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) note(`[failed] ${msg.params.type} ${msg.params.errorText}`)
  }
  const send = (method, params = {}) => new Promise((res) => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })) })
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
    return r.result?.result?.value
  }
  await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Network.enable')])
  await send('Emulation.setDeviceMetricsOverride', { width: L.width, height: L.height, screenWidth: L.width, screenHeight: L.height, deviceScaleFactor: L.dpr ?? 1, mobile: Boolean(L.touch) })
  if (L.touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  if (reduced) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  // the cookie notice answered "decline", so it covers nothing and no analytics are ever sent; the recorder of jumps
  const answer = consent ? `try{localStorage.setItem('rtarium:consent',JSON.stringify({v:2,choice:'${consent}',day:'2026-01-01'}))}catch{};` : ''
  await send('Page.addScriptToEvaluateOnNewDocument', { source: answer + readFileSync(join(HERE, 'recorder.js'), 'utf8') })

  const page = {
    name, layout: L, send, evaluate, logs, close,
    on: (method, f) => void heard.set(method, f),
    async goto(path) {
      await send('Page.navigate', { url: BASE + path })
      const t0 = Date.now()
      // the opening has to have played, and gone
      while (Date.now() - t0 < 30000) {
        await sleep(300)
        const ok = await evaluate(`Boolean(document.querySelector('h1')) && document.readyState==='complete' && !document.documentElement.classList.contains('is-opening')`).catch(() => false)
        if (ok) break
      }
      await sleep(1200)
      return Date.now() - t0
    },
    /** waits until the page has stopped moving (its scroll the same for `still` ms) */
    async settle(still = 350, most = 6000) {
      const t0 = Date.now()
      let y = -1, since = Date.now()
      while (Date.now() - t0 < most) {
        const now = await evaluate('Math.round(scrollY*2)/2')
        if (now !== y) { y = now; since = Date.now() } else if (Date.now() - since >= still) break
        await sleep(60)
      }
      return y
    },
    size: () => evaluate('({w:innerWidth,h:innerHeight,y:scrollY,max:document.documentElement.scrollHeight-innerHeight})'),
    async wheel(dy, x = L.width / 2, y = L.height / 2) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }) },
    async move(x, y) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }) },
    async click(x, y) {
      if (L.touch) return page.tap(x, y)
      await page.move(x, y)
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
    },
    async tap(x, y) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await sleep(40)
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
    /** a finger's swipe, in shares of the screen: from (x0,y0) to (x1,y1) */
    async swipe(x0, y0, x1, y1, ms = 160) {
      const n = Math.max(4, Math.round(ms / 16))
      // (an upright tablet's page is laid out narrower than its screen: the shares are of the page as laid out)
      const [w, h] = await evaluate('[innerWidth, innerHeight]')
      const at = (k) => [{ x: w * (x0 + ((x1 - x0) * k) / n), y: h * (y0 + ((y1 - y0) * k) / n) }]
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
      for (let k = 1; k <= n; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k) }); await sleep(12) }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
    /** the middle of an element on the screen, or null */
    at: (sel) => evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,r.height].map(Math.round)})()`),
    checks: () => evaluate(readFileSync(join(HERE, 'checks.js'), 'utf8')),
    async shot(file, quality = 70) {
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality })
      if (r.result?.data) writeFileSync(file, Buffer.from(r.result.data, 'base64'))
    },
  }
  return page
}
