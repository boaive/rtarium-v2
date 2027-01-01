import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { prefersReducedMotion } from '../lib/motion'
import { scrollToY } from '../lib/scroll'
import { trackEnquiry, trackForm } from '../lib/analytics'
import { ENQUIRY_FIELDS, INTERESTS, cleanField, enquiryField, fieldProblem, type Enquiry } from '../content/enquiry'
import { ENQUIRY_ADDRESS, SITE, TURNSTILE_SITE_KEY } from '../content/site'
import { Turnstile, type TurnstileHandle } from '../components/Turnstile'

/**
 * The contact page, kept simple: on the left a photograph of the mesh, full-bleed and darkened, and over it from its top
 * left RTARIUM's slogan large over four lines, its last, RTARIUM, in yellow, and under it the first way to reach us, the
 * email, large in yellow with a copy button (most clients write); on the right, on warm white, the second way, "Or fill
 * in the enquiry…", over the form, in three short steps on the same page: a thin line across its top
 * filling a third a step, the step's number and name over it; then the step's fields, a row each, a faint hairline over
 * each, the label on the left and the line to write on the right (what it is about as four quiet buttons, two by two, a
 * dot each that fills when chosen), what is wrong said under it; and the way on, drawn in line: back, next, and at the
 * last, send. The slogan comes in as the façade's closing card's words do, under a block of its own colour that runs
 * across it and off; the rest rises after, and each step's rows rise in as it opens. Sent to /api/contact (worker/), which
 * saves it and emails it on, numbered field by field. Cloudflare Turnstile on the last step, and a hidden field, catch bots.
 */

type Key = keyof Enquiry
type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent'; ref?: string } | { kind: 'error'; text: string }

/** the form's three steps, and the fields in each */
const STEPS: { name: string; keys: Key[] }[] = [
  { name: 'About you', keys: ['name', 'email', 'phone', 'company'] },
  { name: 'The project', keys: ['interest'] },
  { name: 'Your message', keys: ['message'] },
]

const EMPTY: Enquiry = { name: '', company: '', email: '', phone: '', interest: '', message: '' }

const KIND: Partial<Record<Key, { type: string; auto: string; place: string }>> = {
  name: { type: 'text', auto: 'name', place: 'Your full name' },
  email: { type: 'email', auto: 'email', place: 'name@company.com' },
  phone: { type: 'tel', auto: 'tel', place: 'Your phone' },
  company: { type: 'text', auto: 'organization', place: 'Your company' },
}

/** a send that has had no answer by then is given up, and the visitor can try again (a repeat is recognised) */
const SEND_TIMEOUT_MS = 25_000

const two = (n: number) => String(n).padStart(2, '0')
const field = enquiryField
const stepOf = (k: Key) => STEPS.findIndex((s) => s.keys.includes(k))
/** every field as it is sent: cleaned the same way the server cleans it */
const cleaned = (v: Enquiry) => Object.fromEntries(ENQUIRY_FIELDS.map((f) => [f.key, cleanField(f, v[f.key])])) as Enquiry

/** brings a part of the form out from under the header, if the page stands so that it is there; else the page stays */
function clearOfHeader(el: Element | null | undefined) {
  const bar = document.querySelector('.nav__bar')?.getBoundingClientRect()
  if (!el || !bar) return
  const over = el.getBoundingClientRect().top - (bar.bottom + 14)
  if (over < 0) scrollToY(Math.max(0, window.scrollY + over))
}

/** a line revealed by a block of its own colour: the block runs across it, the words come up under it, it runs off */
function Mask({ k, children }: { k: number; children: ReactNode }) {
  return (
    <span className="ct-mask" style={{ '--k': k } as CSSProperties}>
      <span className="ct-mask__in">{children}</span>
    </span>
  )
}

/**
 * RTARIUM's slogan over the photograph, a line each (the last in yellow): what it is, basalt, a volcanic stone,
 * woven into a mesh, and what it comes to, concrete that lasts, with nothing in it to rust
 */
const SLOGAN: [string, string][] = [
  ['Woven', ''],
  ['from stone.', ''],
  ['', 'Built to'],
  ['', 'outlast.'],
]

/** the email first: most clients write rather than fill in a form. The address large, in the brand's yellow, and a
 * button that copies it (for a computer with no mail program set up) */
function Reach() {
  const email = SITE.contact.email
  const words = useRef<HTMLSpanElement>(null)
  /** copied; or, where the browser will not let a page copy, the address selected for the visitor to copy */
  const [copy, setCopy] = useState<'idle' | 'done' | 'select'>('idle')
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const show = (s: 'done' | 'select') => {
    setCopy(s)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopy('idle'), s === 'done' ? 2400 : 6000)
  }
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(email)
      return show('done')
    } catch {
      // the clipboard refused (an insecure page, a locked-down browser): select the address instead
    }
    const sel = window.getSelection()
    if (words.current && sel) {
      const range = document.createRange()
      range.selectNodeContents(words.current)
      sel.removeAllRanges()
      sel.addRange(range)
    }
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    show(ok ? 'done' : 'select')
  }
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  if (!email) return null
  return (
    <span className="contact__reach ct-rise" style={{ '--d': '0.95s' } as CSSProperties}>
      <span className="contact__reach-line">Contact us on</span>
      <a className="contact__mail" href={`mailto:${email}`}>
        <span ref={words}>{email}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 12 12 4M5.5 4H12v6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </a>
      <button type="button" className={`contact__copy ${copy === 'done' ? 'is-done' : ''}`} onClick={onCopy}>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
          {copy === 'done' ? (
            <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          ) : (
            <path d="M5.5 5.5V2.5h8v8h-3M2.5 5.5h8v8h-8z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          )}
        </svg>
        <span aria-live="polite">
          {copy === 'done' ? 'Copied' : copy === 'select' ? `Selected: press ${mac ? 'Cmd' : 'Ctrl'}+C` : 'Copy address'}
        </span>
      </button>
    </span>
  )
}

function ArrowIcon({ back = false }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" style={back ? { transform: 'rotate(180deg)' } : undefined}>
      <path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

export function Contact({ labelledBy, points }: { labelledBy: string; points?: ReactNode }) {
  const page = useRef<HTMLElement>(null)
  const rows = useRef<HTMLDivElement>(null)
  const [v, setV] = useState<Enquiry>(EMPTY)
  const [trap, setTrap] = useState('')
  const [step, setStep] = useState(0)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [wrong, setWrong] = useState<Partial<Record<Key, string>>>({})
  /** Turnstile's one-use token, once the check has passed; and the widget, to reset it after a failed send */
  const [token, setToken] = useState('')
  const verify = useRef<TurnstileHandle | null>(null)
  /** the check could not load or failed; and a count that, raised, puts up a fresh widget */
  const [trouble, setTrouble] = useState(false)
  const [verifyTry, setVerifyTry] = useState(0)
  /** moved on or back by the visitor (not the page's first showing): the step's first field takes the cursor */
  const moved = useRef(false)
  const started = useRef(false)
  /** the first time a visitor touches the form (once a visit) */
  const begin = () => {
    if (started.current) return
    started.current = true
    trackForm('form_start')
  }
  const last = step === STEPS.length - 1

  // the words come in as the closing card's do, once, as the page opens; once in, they stay. Never left hidden: it plays
  // on the next frames, as soon as any of it is in view, or in a moment whatever happens. Without script, or under
  // reduced motion, they are simply there
  useEffect(() => {
    const el = page.current
    if (!el || prefersReducedMotion()) return
    el.classList.add('is-armed')
    const play = () => el.classList.add('is-in')
    let raf = requestAnimationFrame(() => (raf = requestAnimationFrame(play)))
    const io = new IntersectionObserver(([e]) => e.isIntersecting && play())
    io.observe(el)
    const late = window.setTimeout(play, 1200)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.clearTimeout(late)
      el.classList.remove('is-armed', 'is-in')
    }
  }, [])

  useEffect(() => {
    if (!moved.current) return
    rows.current?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true })
    // (a step opened from the foot of a longer one: its name and first field in sight, not up behind the header)
    clearOfHeader(page.current?.querySelector('.ct-progress'))
  }, [step])

  // (sent: the thanks, shorter than the step it takes the place of, in sight too)
  useEffect(() => {
    if (state.kind === 'sent') clearOfHeader(page.current?.querySelector('.ct-done'))
  }, [state.kind])

  const set = (k: Key, val: string) => {
    setV((o) => ({ ...o, [k]: val }))
    if (wrong[k]) setWrong((w) => ({ ...w, [k]: undefined }))
    if (state.kind === 'error') setState({ kind: 'idle' })
  }

  /** a step's fields, checked: what is wrong with each is said under it, and the first takes the cursor */
  const check = (s: number) => {
    const w: Partial<Record<Key, string>> = {}
    for (const k of STEPS[s].keys) {
      const f = field(k)
      const p = fieldProblem(f, cleanField(f, v[k]))
      if (p) w[k] = p
    }
    setWrong((o) => {
      const next = { ...o }
      for (const k of STEPS[s].keys) next[k] = w[k]
      return next
    })
    const first = STEPS[s].keys.find((k) => w[k])
    if (first) trackForm('form_error', { field: first, step_name: STEPS[s].name })
    if (first && s === step) {
      const el = page.current?.querySelector<HTMLElement>(`[name="${first}"]`)
      el?.focus()
      clearOfHeader(el?.closest('.ct-row'))
    }
    return !first
  }

  /** on to the next step once this one is right, or back to the one before */
  const go = (to: number) => {
    if (to < 0 || to >= STEPS.length || to === step) return
    if (to > step && !check(step)) return
    moved.current = true
    setStep(to)
    trackForm('form_step', { step_number: to + 1, step_name: STEPS[to].name })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!last) return go(step + 1)
    if (state.kind === 'sending') return
    // every step once more, in case one was gone back to and changed
    for (let s = 0; s < STEPS.length; s++)
      if (!check(s)) {
        moved.current = true
        setStep(s)
        return
      }
    if (!token) {
      trackForm('form_send_failed', { reason: 'verification' })
      setState({
        kind: 'error',
        text: trouble
          ? `The verification check did not load. Try it again below, or write to ${ENQUIRY_ADDRESS}.`
          : 'Please wait for the verification check below to finish, then send.',
      })
      return
    }
    setState({ kind: 'sending' })
    // a token is good for one try: whatever happens, the next try needs a fresh one
    const fresh = () => {
      setToken('')
      verify.current?.reset()
    }
    const stop = new AbortController()
    const late = window.setTimeout(() => stop.abort(), SEND_TIMEOUT_MS)
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cleaned(v), website: trap, turnstileToken: token }),
        signal: stop.signal,
      })
      const out = (await r.json().catch(() => ({}))) as { ok?: boolean; ref?: string; error?: string; field?: string }
      if (r.ok && out.ok) {
        trackEnquiry(v.interest, out.ref)
        setState({ kind: 'sent', ref: out.ref })
      }
      else {
        fresh()
        trackForm('form_send_failed', { reason: 'server', ...(out.field ? { field: out.field } : {}) })
        // the server found a field wrong: back to its step, said under it as the form says it
        const k = ENQUIRY_FIELDS.find((f) => f.key === out.field)?.key
        if (k && out.error) {
          setWrong((o) => ({ ...o, [k]: out.error }))
          moved.current = true
          setStep(stepOf(k))
          setState({ kind: 'error', text: `${field(k).label}: ${out.error}.` })
        } else setState({ kind: 'error', text: out.error ?? 'The enquiry could not be sent. Please try again.' })
      }
    } catch {
      fresh()
      trackForm('form_send_failed', { reason: stop.signal.aborted ? 'timeout' : 'network' })
      setState({
        kind: 'error',
        text: stop.signal.aborted ? 'This is taking too long. Please try again.' : 'No connection. Please try again.',
      })
    } finally {
      window.clearTimeout(late)
    }
  }

  const again = () => {
    setV(EMPTY)
    setWrong({})
    setTrouble(false)
    setStep(0)
    moved.current = true
    setState({ kind: 'idle' })
  }

  /** a row: the label on the left, the line to write on (or the choices) on the right, what is wrong under it */
  const row = (k: Key, i: number) => {
    const f = field(k)
    const id = `cf-${k}`
    const style = { '--i': i } as CSSProperties
    const label = (
      <>
        {f.label}
        {f.required && <i aria-hidden="true"> *</i>}
      </>
    )
    const err = wrong[k] ? (
      <span className="ct-row__wrong" id={`${id}-err`}>
        {wrong[k]}
      </span>
    ) : null
    const described = wrong[k] ? `${id}-err` : undefined
    // what it is about: its choices laid out, two by two, a quiet button each with a dot that fills when chosen
    if (k === 'interest')
      return (
        <div key={k} className={`ct-row ${wrong[k] ? 'is-wrong' : ''}`} style={style} role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={described}>
          <span className="ct-row__label" id={`${id}-label`}>
            {label}
          </span>
          <div className="ct-row__field">
            <div className="ct-opts">
              {INTERESTS.map((x) => (
                <label key={x} className={`ct-opt ${v.interest === x ? 'is-on' : ''}`}>
                  <input type="radio" name="interest" value={x} checked={v.interest === x} onChange={() => set('interest', x)} />
                  <i aria-hidden="true" />
                  {x}
                </label>
              ))}
            </div>
            {err}
          </div>
        </div>
      )
    const common = { id, name: k, maxLength: f.max, required: f.required, value: v[k], 'aria-invalid': !!wrong[k], 'aria-describedby': described }
    return (
      <div key={k} className={`ct-row ${wrong[k] ? 'is-wrong' : ''}`} style={style}>
        <label className="ct-row__label" htmlFor={id}>
          {label}
        </label>
        <div className="ct-row__field">
          {k === 'message' ? (
            <textarea {...common} className="ct-input ct-input--area" rows={4} placeholder="The project, its size, when it starts" onChange={(e) => set(k, e.target.value)} />
          ) : (
            <input {...common} className="ct-input" type={KIND[k]!.type} autoComplete={KIND[k]!.auto} placeholder={KIND[k]!.place} onChange={(e) => set(k, e.target.value)} />
          )}
          {err}
        </div>
      </div>
    )
  }

  return (
    <section ref={page} className="contact" aria-labelledby={labelledBy}>
      {/* the photograph; over it the label, the slogan, and what to tell us */}
      <figure className="contact__media">
        <img src="/img/client/c1.webp" alt="RTARIUM's basalt mesh, close up" />
        <figcaption className="contact__brand">
          {/* the slogan, a line at a time: what it is in white, what it comes to in the brand's yellow */}
          <span className="contact__slogan">
            {SLOGAN.map(([words, lit], j) => (
              <Mask key={words + lit} k={j}>
                {words}
                {lit && <span className="contact__lit">{lit}</span>}
              </Mask>
            ))}
          </span>
          <Reach />
          {points}
        </figcaption>
      </figure>

      {/* the form alone, on warm white, in three steps */}
      <div className="contact__side on-light">
        <h1 id={labelledBy} className="visually-hidden">
          Contact
        </h1>

        {state.kind === 'sent' ? (
          <div className="ct-done" role="status">
            <div className="ct-progress" aria-hidden="true">
              <p className="ct-progress__label">
                <span className="num">✓</span> Sent
              </p>
              <span className="ct-progress__track">
                <i style={{ '--p': 1 } as CSSProperties} />
              </span>
            </div>
            <p className="ct-done__title">
              <span className="ct-done__tick" aria-hidden="true">
                ✓
              </span>
              Thank you. Your enquiry is with us.
            </p>
            <p className="ct-done__line">
              We will answer you at {v.email || 'the address you gave'}.
              {state.ref ? (
                <>
                  {' '}
                  Reference <span className="num">{state.ref}</span>.
                </>
              ) : null}
            </p>
            <button type="button" className="ct-btn" onClick={again}>
              <span className="ct-btn__label">Send another enquiry</span>
              <span className="ct-btn__cell">
                <ArrowIcon />
              </span>
            </button>
          </div>
        ) : (
          <form className="ct-form ct-rise" style={{ '--d': '0.3s' } as CSSProperties} onSubmit={submit} noValidate onFocusCapture={begin} onInputCapture={begin}>
            {/* the second way, after the email beside it */}
            <p className="ct-alt">Or fill in the enquiry, and we&rsquo;ll contact you soon.</p>
            {/* where the visitor is: the step's number and name, and a thin line filling a third a step */}
            <div className="ct-progress">
              <p className="ct-progress__label" aria-live="polite">
                <span className="num">
                  {two(step + 1)} / {two(STEPS.length)}
                </span>
                <span className="ct-progress__name">{STEPS[step].name}</span>
              </p>
              <span
                className="ct-progress__track"
                role="progressbar"
                aria-label="Steps of the enquiry"
                aria-valuemin={1}
                aria-valuemax={STEPS.length}
                aria-valuenow={step + 1}
              >
                <i style={{ '--p': (step + 1) / STEPS.length } as CSSProperties} />
              </span>
            </div>

            {/* the step's fields: they rise in as it opens */}
            <div ref={rows} key={step} className="ct-rows">
              {STEPS[step].keys.map((k, i) => row(k, i))}
            </div>

            {/* the last step: Cloudflare's check that a person is sending it */}
            {last && (
              <Turnstile
                key={verifyTry}
                siteKey={TURNSTILE_SITE_KEY}
                handle={verify}
                onToken={(t) => {
                  setToken(t)
                  setTrouble(false)
                  if (state.kind === 'error') setState({ kind: 'idle' })
                }}
                onExpire={() => setToken('')}
                onError={() => setTrouble(true)}
              />
            )}
            {/* the check could not load or failed: what to do, and another way to reach us */}
            {last && trouble && (
              <p className="ct-verify-trouble" role="alert">
                The verification check did not load. Check your connection, or allow challenges.cloudflare.com if a blocker
                is on, then{' '}
                <span className="ct-nowrap">
                  <button
                    type="button"
                    className="ct-link"
                    onClick={() => {
                      setTrouble(false)
                      setVerifyTry((n) => n + 1)
                    }}
                  >
                    try again
                  </button>
                  .
                </span>{' '}
                Or write to us at <a href={`mailto:${ENQUIRY_ADDRESS}`}>{ENQUIRY_ADDRESS}</a>.
              </p>
            )}

            {/* for bots only: a person never sees it. Named so that browsers and password managers leave it alone */}
            <label className="ct-trap" aria-hidden="true">
              Leave this empty
              <input
                type="text"
                name="ct-extra"
                tabIndex={-1}
                autoComplete="off"
                data-1p-ignore=""
                data-lpignore="true"
                data-bwignore=""
                data-form-type="other"
                value={trap}
                onChange={(e) => setTrap(e.target.value)}
              />
            </label>

            <div className="ct-foot">
              {step > 0 && (
                <button type="button" className="ct-btn ct-btn--back" onClick={() => go(step - 1)}>
                  <span className="ct-btn__cell">
                    <ArrowIcon back />
                  </span>
                  <span className="ct-btn__label">Back</span>
                </button>
              )}
              <button type="submit" className="ct-btn" disabled={state.kind === 'sending'}>
                <span className="ct-btn__label">{last ? (state.kind === 'sending' ? 'Sending…' : 'Send enquiry') : 'Next'}</span>
                <span className="ct-btn__cell">
                  <ArrowIcon />
                </span>
              </button>
              <p className="ct-note" role={state.kind === 'error' ? 'alert' : undefined}>
                {state.kind === 'error' ? state.text : 'Fields marked * are needed.'}
              </p>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
