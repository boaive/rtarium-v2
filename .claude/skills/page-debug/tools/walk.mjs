// Walks a page from top to foot as a visitor does, a notch (or a swipe) at a time, and at every rest takes the screen and
// runs checks.js on it. One browser per layout, all at once (three at most).
//   node walk.mjs home owner
//   node walk.mjs facade-cladding owner,phone,tablet [--fallback] [--reduced] [--back] [--max=60] [--wait=1300]
// Writes <OUT>/<page>/<layout>/NN-section.jpg, report.json and contact sheets; prints what was found, each thing once.
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { open, sleep } from './browser.mjs'

const [page = 'home', layouts = 'owner', ...flags] = process.argv.slice(2)
// (named without a leading slash: Git Bash turns "/x" into a Windows path)
const path = page === 'home' ? '/' : `/${page.replace(/^\/|\/$/g, '')}/`
const has = (f) => flags.includes(`--${f}`)
const val = (f, d) => Number(flags.find((x) => x.startsWith(`--${f}=`))?.split('=')[1] ?? d)
const OUT = process.env.OUT ?? join(tmpdir(), 'rtarium-debug')
const slug = path.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home'
const kind = has('fallback') ? '-fallback' : has('reduced') ? '-reduced' : ''

async function walk(name) {
  const dir = join(OUT, slug, name + kind)
  if (existsSync(dir)) rmSync(dir, { recursive: true })
  mkdirSync(dir, { recursive: true })
  const p = await open(name, { reduced: has('reduced') })
  const found = new Map()
  const stops = []
  try {
    const load = await p.goto(path + (has('fallback') ? '?fallback' : ''))
    const see = async (tag) => {
      const c = await p.checks()
      const file = `${String(stops.length).padStart(2, '0')}-${tag}${c.section.replace(/[^\w-]/g, '')}-y${c.y}.jpg`
      await p.shot(join(dir, file))
      stops.push({ file, y: c.y, section: c.section })
      for (const i of c.issues) {
        const k = `${i.kind}|${i.where}|${i.what.replace(/\d+/g, '#')}`
        if (!found.has(k)) found.set(k, { ...i, at: [stops.length - 1] })
        else found.get(k).at.push(stops.length - 1)
      }
      return c
    }
    await see('')
    const turns = []
    const go = async (dir) => {
      const max = val('max', 60)
      let stuck = 0
      for (let k = 0; k < max; k++) {
        const { y, max: end, h } = await p.size()
        if (dir > 0 ? y >= end - 2 : y <= 1) break
        await p.evaluate('window.__rec.y.length=0')
        if (p.layout.touch) await p.swipe(0.5, dir > 0 ? 0.78 : 0.24, 0.5, dir > 0 ? 0.24 : 0.78, 150)
        else for (let n = 0; n < val('notches', 1); n++) await p.wheel(dir * 120)
        await sleep(200)
        const to = await p.settle(500)
        await sleep(val('wait', 1300))
        // did the page ever go back on itself on the way?
        const back = await p.evaluate(`(()=>{const a=window.__rec.y.map(v=>v[1]);let hi=a[0]??0,b=0;for(const v of a){if(${dir > 0}){hi=Math.max(hi,v);b=Math.max(b,hi-v)}else{hi=Math.min(hi,v);b=Math.max(b,v-hi)}}return Math.round(b)})()`)
        if (back > 3) turns.push(`from y ${Math.round(y)}: ${back}px back on itself`)
        if (Math.abs(to - y) < 2) { if (++stuck > 3) { turns.push(`stuck at y ${Math.round(y)} of ${end}`); break } } else stuck = 0
        await see(dir < 0 ? 'up-' : '')
        void h
      }
    }
    await go(1)
    if (has('back')) await go(-1)
    const rec = await p.evaluate('({shifts:__rec.shifts,stalls:__rec.stalls})')
    const { max } = await p.size()
    const report = { path, layout: name + kind, loadMs: load, stops, scroll: turns, shifts: rec.shifts.filter((s) => s.y > 0 || s.t > load), stalls: rec.stalls.filter((s) => s.t > load), console: p.logs, issues: [...found.values()] }
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 1))
    const wide = !p.layout.touch || name === 'tabletwide'
    spawnSync('python', [join(dirname(fileURLToPath(import.meta.url)), 'sheet.py'), dir, wide ? '3' : '6', wide ? '640' : '320', wide ? '9' : '12'])
    const lines = [`\n##### ${path} · ${name + kind} · ${stops.length} stops, foot at ${max}, opened in ${load} ms`, `sections: ${[...new Set(stops.map((s) => s.section))].join(' > ')}`]
    if (turns.length) lines.push('SCROLL ' + turns.join('; '))
    if (report.shifts.length) lines.push('SHIFTS ' + report.shifts.slice(0, 8).map((s) => `${s.v} at y${s.y} (${s.who.join(', ')})`).join('; '))
    if (report.stalls.length) lines.push('STALLS ' + report.stalls.slice(0, 8).map((s) => `${s.ms}ms at y${s.y}`).join('; '))
    if (p.logs.length) lines.push('CONSOLE\n  ' + p.logs.slice(0, 10).join('\n  '))
    for (const i of report.issues) lines.push(`${i.kind} @${i.at.slice(0, 4).join(',')}${i.at.length > 4 ? '…' : ''}  ${i.what}   [${i.where}]`)
    return lines.join('\n')
  } finally {
    await p.close()
  }
}

const names = layouts.split(',')
for (let i = 0; i < names.length; i += 3) {
  const done = await Promise.all(names.slice(i, i + 3).map((n) => walk(n).catch((e) => `\n##### ${n} FAILED ${e.message}`)))
  console.log(done.join('\n'))
}
process.exit(0)
