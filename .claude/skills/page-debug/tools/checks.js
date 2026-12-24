// what a careful eye would catch on the screen as it stands now; returns a list of { kind, what, where }
;(() => {
  const W = document.documentElement.clientWidth
  const H = innerHeight
  const touch = navigator.maxTouchPoints > 0
  const out = []
  const add = (kind, what, el) => out.push({ kind, what, where: name(el) })
  const name = (el) => {
    const parts = []
    for (let e = el; e && e !== document.body && parts.length < 3; e = e.parentElement) parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''))
    return parts.join(' > ')
  }
  // every painted thing can be found by its point, also those that let the pointer through
  const st = document.createElement('style')
  st.textContent = '*{pointer-events:auto !important}'
  document.head.appendChild(st)
  try {
    if (document.documentElement.scrollWidth > W + 1) add('sideways-scroll', `page is ${document.documentElement.scrollWidth - W}px wider than the screen`, document.documentElement)
    const faded = (el) => {
      let o = 1
      for (let e = el; e; e = e.parentElement) {
        const c = getComputedStyle(e)
        if (c.visibility === 'hidden' || c.display === 'none') return 0
        o *= +c.opacity
      }
      return o
    }
    const paints = (e) => {
      if (/^(IMG|VIDEO|INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) return true
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) return true
      const c = getComputedStyle(e)
      return !/^rgba\(.*, 0\)$|^transparent$/.test(c.backgroundColor) || c.backgroundImage !== 'none'
    }
    const clipOf = (el) => {
      let b = { l: -1e5, t: -1e5, r: 1e5, b: 1e5, by: null }
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const c = getComputedStyle(e)
        if (c.position === 'fixed') break
        const p = e.parentElement
        if (!p) break
        const pc = getComputedStyle(p)
        const r = p.getBoundingClientRect()
        if (pc.overflowX !== 'visible' && p !== document.body && p !== document.documentElement) { if (r.left > b.l) (b.l = r.left), (b.by = p); if (r.right < b.r) (b.r = r.right), (b.by = p) }
        if (pc.overflowY !== 'visible' && p !== document.body && p !== document.documentElement) { if (r.top > b.t) (b.t = r.top), (b.by = p); if (r.bottom < b.b) (b.b = r.bottom), (b.by = p) }
      }
      return b
    }
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const items = []
    for (let n; (n = tw.nextNode()); ) {
      const text = n.data.trim()
      const el = n.parentElement
      if (!text || !el || el.closest('script,style,noscript,svg,.opener')) continue
      const rg = document.createRange()
      rg.selectNodeContents(n)
      const rects = [...rg.getClientRects()].filter((r) => r.width > 1 && r.height > 1)
      if (!rects.length) continue
      const l = Math.min(...rects.map((r) => r.left)), r = Math.max(...rects.map((r) => r.right)), t = Math.min(...rects.map((r) => r.top)), b = Math.max(...rects.map((r) => r.bottom))
      if (b < 0 || t > H || r < 0 || l > W) continue
      if (faded(el) < 0.25) continue
      const size = parseFloat(getComputedStyle(el).fontSize)
      // painted: found at some of its own points
      let hit = 0, tried = 0, cover = null
      for (const q of rects) for (const fx of [0.08, 0.5, 0.92]) {
        const x = q.left + q.width * fx, y = q.top + q.height * 0.5
        if (x < 0 || x >= W || y < 0 || y >= H) continue
        tried++
        // (the first thing there that is really painted: nothing hidden or faded out, and never a see-through canvas)
        const top = document.elementsFromPoint(x, y).find((e) => e === el || (e.tagName !== 'CANVAS' && faded(e) > 0.25 && (e.contains(el) || el.contains(e) || paints(e))))
        if (top && (top === el || el.contains(top) || top.contains(el))) hit++
        else cover = top
      }
      if (!tried || !hit) continue
      items.push({ el, text, rects, l, r, t, b, size, hit, tried })
      const say = `"${text.slice(0, 46)}"`
      if (hit < tried && cover && !el.closest('nav,.nav') && !cover.closest('nav,.nav,header')) add('covered', `${say} partly under ${name(cover)}`, el)
      if (l < -1 || r > W + 1) add('off-screen', `${say} runs ${Math.round(Math.max(-l, r - W))}px past the ${l < -1 ? 'left' : 'right'} edge`, el)
      const c = clipOf(el)
      const inkT = t + size * 0.12, inkB = b - size * 0.12
      if (c.by && (l < c.l - 1.5 || r > c.r + 1.5)) add('clipped', `${say} cut ${Math.round(Math.max(c.l - l, r - c.r))}px at the side by ${name(c.by)}`, el)
      if (c.by && (inkT < c.t - 2 || inkB > c.b + 2) && inkB > c.t && inkT < c.b) add('clipped', `${say} cut ${Math.round(Math.max(c.t - inkT, inkB - c.b))}px in height by ${name(c.by)}`, el)
      if (size < (touch ? 11 : 11)) add('tiny-text', `${say} at ${size.toFixed(1)}px`, el)
      // one short word alone on the last line of a heading
      if (/^H[1-3]$/.test(el.tagName) && rects.length > 1) {
        const last = rects[rects.length - 1], long = Math.max(...rects.map((q) => q.width))
        if (last.width < long * 0.22 && last.top > rects[0].top + 4) add('widow', `${say} leaves a short last line`, el)
      }
    }
    // words over words
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j]
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
      let worst = 0
      for (const p of a.rects) for (const q of b.rects) {
        const ia = a.size * 0.18, ib = b.size * 0.18
        const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left), oy = Math.min(p.bottom - ia, q.bottom - ib) - Math.max(p.top + ia, q.top + ib)
        if (ox > 2 && oy > 2) worst = Math.max(worst, Math.min(ox, oy))
      }
      if (worst > 2) add('overlap', `"${a.text.slice(0, 30)}" and "${b.text.slice(0, 30)}" cross by ${Math.round(worst)}px`, b.el)
    }
    // edges that almost, but do not, line up (their boxes; big type is judged by its ink, so left out over 60px)
    const edges = new Map()
    for (const it of items) {
      // (display type: its side bearing is optical, judged by eye on the sheet; bare figures likewise)
      if (it.size > 36 || /^[\d./ ]+$/.test(it.text)) continue
      if (it.el.closest('nav,.nav,button,a') || getComputedStyle(it.el).textAlign !== 'start' && getComputedStyle(it.el).textAlign !== 'left') continue
      const k = Math.round(it.l * 2) / 2
      if (!edges.has(k)) edges.set(k, it)
    }
    const xs = [...edges.keys()].sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i++) {
      const d = xs[i] - xs[i - 1]
      if (d >= 1.5 && d <= 7) add('near-miss', `"${edges.get(xs[i - 1]).text.slice(0, 26)}" at x ${xs[i - 1]} and "${edges.get(xs[i]).text.slice(0, 26)}" at x ${xs[i]}: ${d}px apart`, edges.get(xs[i]).el)
    }
    // pictures
    for (const im of document.querySelectorAll('img')) {
      const r = im.getBoundingClientRect()
      if (r.bottom < 0 || r.top > H || r.width < 2 || faded(im) < 0.2) continue
      if (im.complete && !im.naturalWidth) add('broken-image', im.currentSrc || im.src, im)
      const f = getComputedStyle(im).objectFit
      if (im.naturalWidth && f === 'fill' && Math.abs(r.width / r.height / (im.naturalWidth / im.naturalHeight) - 1) > 0.03) add('stretched-image', im.currentSrc, im)
    }
    for (const v of document.querySelectorAll('video')) if (v.error) add('broken-video', v.currentSrc, v)
    // things to press, by the pointer's own rules
    st.disabled = true
    for (const c of document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=tab]')) {
      const r = c.getBoundingClientRect()
      if (r.width < 1 || r.height < 1 || r.top < 0 || r.bottom > H || r.right < 0 || r.left > W || faded(c) < 0.4 || c.disabled) continue
      const say = (c.getAttribute('aria-label') || c.textContent || c.name || '').trim().slice(0, 40)
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      if (top && !(top === c || c.contains(top) || top.contains(c))) { add('control-covered', `"${say}" is under ${name(top)}`, c); continue }
      if (r.left < -1 || r.right > W + 1) add('control-off-screen', `"${say}"`, c)
      const least = touch ? 32 : 20
      const inline = getComputedStyle(c).display === 'inline'
      if (!inline && (r.height < least || r.width < least)) add('small-target', `"${say}" ${Math.round(r.width)}x${Math.round(r.height)}`, c)
      if (!say) add('no-name', 'a control with no name for a screen reader', c)
    }
  } finally {
    st.remove()
  }
  const mid = document.elementFromPoint(W / 2, H / 2)
  const sec = mid && mid.closest('section,footer')
  return { y: Math.round(scrollY), w: W, h: H, section: sec ? sec.id || sec.className.toString().split(/\s+/)[0] : '?', issues: out }
})()
