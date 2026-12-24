import { useEffect, useRef } from 'react'
import { Link } from '../lib/router'
import { APPLICATIONS, SITE } from '../content/site'
import { setShared } from '../three/stageStore'
import { Liquid } from './Liquid'
import { useIsCompact } from '../lib/motion'
import { openConsentSettings } from '../lib/analytics'
import { DATA_SHEET } from '../content/technical'

/**
 * A phone's footer, simple and clean, all of it set to the left: the name large with its maker under it, what to do next
 * in two lines of small type and a small outlined button, then the site map in two columns between two rules, and the
 * fine print and the year, a black band at the foot
 */
function FooterPhone({ inverse = false }: { inverse?: boolean }) {
  const Map = inverse ? 'div' : 'nav'
  return (
    <div className="footm">
      <p className="footm__word" aria-hidden="true">
        RTARIUM
      </p>
      <p className="footm__by">
        <span>by</span>
        <img src={inverse ? '/brand/hemisphere-one-logo.png' : '/brand/hemisphere-one-logo-ink.png'} alt={inverse ? '' : 'HEMISPHERE ONE'} width={900} height={171} loading="lazy" decoding="async" />
      </p>
      <p className="footm__line">
        Bring RTARIUM into your next project.
        <br />
        Talk to our team about your requirements.
      </p>
      <Link to="/contact" className="footm__cta">
        Contact HEMISPHERE ONE
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M4 12 12 4M5.5 4H12v6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </Link>
      <Map className="footm__map" aria-label={inverse ? undefined : 'Site map'}>
        <div>
          <h2 className="footm__head">Technology</h2>
          <ul>
            <li>
              <Link to="/#about">About RTARIUM</Link>
            </li>
            <li>
              <Link to="/#innovation">Innovation</Link>
            </li>
            <li>
              <Link to="/#tech">Tech Space</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="footm__head">Applications</h2>
          <ul>
            {APPLICATIONS.map((a) => (
              <li key={a.id}>
                <Link to={a.path}>{a.title}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="footm__head">Company</h2>
          <ul>
            <li>
              <Link to="/contact">Contact</Link>
            </li>
            {SITE.contact.email && (
              <li>
                <a href={`mailto:${SITE.contact.email}`}>{SITE.contact.email}</a>
              </li>
            )}
            {SITE.profiles.map((p) => (
              <li key={p.href}>
                <a href={p.href} target="_blank" rel="noopener">
                  {p.label}
                </a>
              </li>
            ))}
            <li>
              <Link to="/privacy">Privacy</Link>
            </li>
            <li>
              <button type="button" className="footer__link" onClick={openConsentSettings}>
                Cookie settings
              </button>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="footm__head">Resources</h2>
          <ul>
            <li>
              <a href={DATA_SHEET} download>
                Data sheet
              </a>
            </li>
            <li>
              <Link to="/#tech">All figures</Link>
            </li>
          </ul>
        </div>
      </Map>
      <div className="footm__base">
        <p className="footm__legal">
          Technical figures describe the tested materials and configurations. The 3D model is a visual reconstruction made to
          explain the product. Applications are subject to project-specific engineering and validation.
        </p>
        <p className="footm__year">© {new Date().getFullYear()} RTARIUM by HEMISPHERE ONE. <span>All rights reserved.</span></p>
      </div>
    </div>
  )
}

/** The footer's content. `inverse` is the yellow-on-black copy shown only inside the liquid. */
function FooterContent({ inverse = false }: { inverse?: boolean }) {
  const Map = inverse ? 'div' : 'nav'
  return (
    <>
      <div className="footer__top">
        <p className="footer__line">Bring RTARIUM into your next project. Talk to our team about your design, dimensions and reinforcement requirements.</p>
        {/* the email first (the way most clients reach RTARIUM), the contact page under it */}
        <div className="footer__reach">
          {SITE.contact.email && (
            <a href={`mailto:${SITE.contact.email}`} className="footer__mail">
              {SITE.contact.email}
            </a>
          )}
          <Link to="/contact" className="pill pill--ink footer__cta">
            Contact HEMISPHERE ONE
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 12 12 4M5.5 4H12v6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </Link>
        </div>
      </div>

      <Map className="footer__map" aria-label={inverse ? undefined : 'Site map'}>
        <div>
          <h2 className="footer__head">Technology</h2>
          <ul>
            <li>
              <Link to="/#about">About RTARIUM</Link>
            </li>
            <li>
              <Link to="/#innovation">Innovation</Link>
            </li>
            <li>
              <Link to="/#tech">Tech Space</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="footer__head">Applications</h2>
          <ul>
            {APPLICATIONS.map((a) => (
              <li key={a.id}>
                <Link to={a.path}>{a.title}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="footer__head">Company</h2>
          <ul>
            <li>
              <Link to="/contact">Contact</Link>
            </li>
            {SITE.contact.email && (
              <li>
                <a href={`mailto:${SITE.contact.email}`}>{SITE.contact.email}</a>
              </li>
            )}
            {SITE.profiles.map((p) => (
              <li key={p.href}>
                <a href={p.href} target="_blank" rel="noopener">
                  {p.label}
                </a>
              </li>
            ))}
            <li>
              <Link to="/privacy">Privacy</Link>
            </li>
            <li>
              <button type="button" className="footer__link" onClick={openConsentSettings}>
                Cookie settings
              </button>
            </li>
          </ul>
        </div>
        <p className="footer__legal">
          Technical figures describe the tested materials and configurations. The 3D model is a visual reconstruction made to
          explain the product. Applications are subject to project-specific engineering and validation.
        </p>
      </Map>

      <div className="footer__name">
        <p className="footer__word" aria-hidden="true">
          RTARIUM
        </p>
        <p className="footer__base">
          <span>© {new Date().getFullYear()} RTARIUM by HEMISPHERE ONE</span>
          <img src={inverse ? '/brand/hemisphere-one-logo.png' : '/brand/hemisphere-one-logo-ink.png'} alt={inverse ? '' : 'HEMISPHERE ONE'} width={900} height={171} loading="lazy" decoding="async" />
        </p>
      </div>
    </>
  )
}

/**
 * The close: one full yellow screen (`screen`: the homepage and the Façade & Cladding pages), the next
 * step, the site map, and the name set at full width.
 * While the cursor moves, a black liquid follows it and the yellow turns black where it flows;
 * inside it the footer reads yellow (an exact copy clipped to it, not a blend).
 */
export function Footer({ screen = false }: { screen?: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const inverse = useRef<HTMLDivElement>(null)
  // on a phone the footer is a long page foot, read at its own pace: the page is not brought to a screen inside it (lib/scroll.ts)
  const compact = useIsCompact()
  // the header takes the footer's yellow once it holds the middle of the screen; a page that sets the
  // header's ground from what is under the header itself (data-own-ground) does the footer too
  // (told by an observer, a line across the middle of the screen: read off the page on every scroll, the footer had the
  // page laid out again each frame, on every page, after the sections had written their own styles)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (document.documentElement.hasAttribute('data-own-ground')) return
        if (e.isIntersecting) setShared({ chapter: 'footer', step: 0, ground: 'yellow' })
      },
      { rootMargin: '-50% 0px -49% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <footer ref={ref} className={`footer ${screen ? 'footer--screen' : ''}`} data-screen="yellow" data-flow={compact ? '' : undefined}>
      <div className="footer__body">{compact ? <FooterPhone /> : <FooterContent />}</div>
      {/* (a phone's footer has no liquid: under a finger it was a black blot that followed the scroll) */}
      {!compact && (
        <>
          <Liquid reveal={inverse} />
          <div ref={inverse} className="footer__body footer__body--inverse" aria-hidden="true" inert>
            <FooterContent inverse />
          </div>
        </>
      )}
    </footer>
  )
}
