// Lists a page's sections in order, with their headings and everything in them that can be pressed or typed in: what the
// checklist is made from.   node map.mjs facade-cladding,contact [layout]
import { open } from './browser.mjs'
const [pages = 'home', layout = 'owner'] = process.argv.slice(2)
const p = await open(layout)
for (const page of pages.split(',')) {
  await p.goto(page === 'home' ? '/' : `/${page}/`)
  const list = await p.evaluate(`(()=>{
    const main=document.querySelector('main'); const vh=innerHeight
    const secs=[...document.querySelectorAll('main section, main article, footer')].filter(s=>!s.parentElement.closest('section,article')&&s.getBoundingClientRect().height>4)
    return secs.map(s=>{const r=s.getBoundingClientRect(); const h=[...s.querySelectorAll('h1,h2,h3')].map(x=>x.innerText.replace(/\\s+/g,' ').trim()).filter(Boolean)
      const c=[...s.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=tab],[role=slider]')].map(x=>(x.tagName.toLowerCase()+':'+(x.getAttribute('aria-label')||x.innerText||x.name||'').replace(/\\s+/g,' ').trim()).slice(0,44))
      return {id:s.id||String(s.className).split(' ')[0],screens:+(r.height/vh).toFixed(1),heads:[...new Set(h)].slice(0,9),controls:[...new Set(c)].slice(0,16),canvas:s.querySelectorAll('canvas').length,video:s.querySelectorAll('video').length}})})()`)
  console.log(`\n## ${page} (${layout})`)
  for (const s of list) console.log(`- ${s.id} | ${s.screens} screens | 3D ${s.canvas} film ${s.video} | ${s.heads.join(' / ')}\n    press: ${s.controls.join(' · ') || 'nothing'}`)
}
await p.close()
process.exit(0)
