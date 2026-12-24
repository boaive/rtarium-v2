// runs before the page's own code: keeps the page's scroll frame by frame, layout shifts and long stalls
;(() => {
  const rec = (window.__rec = { y: [], shifts: [], stalls: [] })
  const tick = () => {
    const y = Math.round(scrollY * 10) / 10
    const last = rec.y[rec.y.length - 1]
    if (!last || last[1] !== y) rec.y.push([Math.round(performance.now()), y])
    if (rec.y.length > 4000) rec.y.splice(0, 2000)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  const name = (n) => (n && n.nodeType === 1 ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/)[0] : '') : '?')
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.value > 0.02 && rec.shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(3), y: Math.round(scrollY), who: (e.sources || []).slice(0, 3).map((s) => name(s.node)) }))).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.duration > 150 && rec.stalls.push({ t: Math.round(e.startTime), ms: Math.round(e.duration), y: Math.round(scrollY) }))).observe({ type: 'longtask', buffered: true })
  } catch {}
})()
