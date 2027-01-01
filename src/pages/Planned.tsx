import { useEffect } from 'react'
import { APPLICATIONS, SITE } from '../content/site'
import { Link } from '../lib/router'
import { Contact } from './ContactForm'
import { setShared } from '../three/stageStore'
import { trackNotFound } from '../lib/analytics'

/**
 * Destinations the homepage links to that are outside this build. Each says plainly that its full
 * page is still to come and gives what is already confirmed, so no link from the homepage dead-ends.
 */
export function ApplicationPage({ id }: { id: string }) {
  const a = APPLICATIONS.find((x) => x.id === id)!
  useEffect(() => {
    document.title = `${a.title} · RTARIUM by HEMISPHERE ONE`
  }, [a])
  return (
    <section className="page" aria-labelledby="page-title">
      <div className="page__copy">
        <h1 id="page-title" className="page__title">
          {a.title}
        </h1>
        <p className="page__lede">{a.intro}</p>
        <ul className="page__points">
          {a.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="page__status">The full {a.title.toLowerCase()} section is in preparation: {a.pages.join(', ')}.</p>
        <div className="page__actions">
          <Link to="/#applications" className="pill pill--solid">
            Back to the homepage
          </Link>
          <Link to="/#tech" className="pill pill--line">
            Tech Space
          </Link>
        </div>
      </div>
      <figure className="page__media">
        <img src={a.image.src} alt={a.image.alt} style={{ objectPosition: a.image.position }} />
        <figcaption>{a.caption}</figcaption>
      </figure>
    </section>
  )
}

/**
 * A page of one warm-white section (Contact, whose form stands under the header's words, Privacy, not found): the header
 * takes the ground of whatever is under it, read on every scroll, the page's warm white or the footer's yellow
 */
export function useHeaderGround() {
  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      const footer = document.querySelector<HTMLElement>('.footer')
      const r = footer?.getBoundingClientRect()
      setShared({ ground: r && r.top <= 40 ? 'yellow' : 'light' })
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    // (after the app's own reset of the header for a new page; and the footer leaves the header to this page: it turned the
    // menu yellow while it still stood on the form's white, Footer)
    document.documentElement.setAttribute('data-own-ground', '')
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.removeAttribute('data-own-ground')
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])
}

export function ContactPage() {
  useEffect(() => {
    document.title = 'Contact · RTARIUM by HEMISPHERE ONE'
  }, [])
  useHeaderGround()
  // (the email leads the page itself; any phone or address goes under it)
  return (
    <Contact
      labelledBy="page-title"
      points={
        SITE.contact.phone || SITE.contact.address ? (
          <ul className="contact__points">
            {SITE.contact.phone && <li>{SITE.contact.phone}</li>}
            {SITE.contact.address && <li>{SITE.contact.address}</li>}
          </ul>
        ) : null
      }
    />
  )
}

export function NotFound() {
  useHeaderGround()
  useEffect(() => {
    document.title = 'Page not found · RTARIUM by HEMISPHERE ONE'
    // a visitor who has accepted analytics may answer a moment after the page came up
    const t = window.setTimeout(trackNotFound, 800)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <section className="page" aria-labelledby="page-title">
      <div className="page__copy">
        <h1 id="page-title" className="page__title">
          This page does not exist.
        </h1>
        <p className="page__lede">The address may have changed. The homepage links to every section of the site.</p>
        <div className="page__actions">
          <Link to="/" className="pill pill--solid">
            Go to the homepage
          </Link>
        </div>
      </div>
    </section>
  )
}
