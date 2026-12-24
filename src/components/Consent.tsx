import { useEffect, useRef } from 'react'
import { Link } from '../lib/router'
import { acceptTracking, closeConsentSettings, declineTracking, useConsent } from '../lib/consent'

/**
 * The cookie notice: one small plate at the foot of the screen until the visitor has answered, and again whenever
 * "Cookie settings" in the footer is chosen. One answer covers both kinds of optional tracking, analytics (Google) and
 * advertising measurement (Meta, LinkedIn). Accept and Decline are the same size and weight, and neither is pre-chosen; until
 * Accept, nothing optional runs and none of Google, Meta or LinkedIn is contacted. A notice that names something new raises
 * CONSENT_VERSION (src/lib/consent.ts), so earlier answers are asked again.
 */
export function Consent() {
  const { choice, open } = useConsent()
  const show = choice === null || open
  const ref = useRef<HTMLElement>(null)

  // a notice the visitor opened themselves (Cookie settings) takes the keyboard; one that simply appears does not
  useEffect(() => {
    if (!open) return
    const from = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('button')?.focus()
    // (and gives it back, once answered or closed, to the button that opened it)
    return () => from?.focus({ preventScroll: true })
  }, [open])

  // Escape closes a notice that was opened from the footer (it keeps the choice already made)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeConsentSettings()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!show) return null
  return (
    <section ref={ref} className="consent" aria-labelledby="consent-title">
      <h2 id="consent-title" className="consent__title">
        Cookies on this site
      </h2>
      <p className="consent__text">
        With your agreement we use Google Analytics to see how the site is used, and the Meta Pixel and LinkedIn Insight
        Tag to measure our ads on Facebook, Instagram and LinkedIn, which Meta and LinkedIn may also use for their own
        advertising. They set cookies. Nothing is sent to Google, Meta or LinkedIn unless you accept. You can change your mind at any time under Cookie settings.{' '}
        <Link to="/privacy">Privacy</Link>
      </p>
      <div className="consent__actions">
        <button type="button" className="consent__btn" onClick={declineTracking}>
          Decline
        </button>
        <button type="button" className="consent__btn" onClick={acceptTracking}>
          Accept
        </button>
      </div>
    </section>
  )
}
