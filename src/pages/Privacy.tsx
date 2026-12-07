import { useEffect } from 'react'
import { GA_ID } from '../lib/analytics'
import { openConsentSettings, useConsent } from '../lib/consent'
import { SITE } from '../content/site'

/**
 * The privacy notice. It says only what the site does today: the enquiry form, the check that a person is sending it,
 * the host, and Google Analytics and the Meta Pixel (both off until accepted, one answer for both). HEMISPHERE ONE
 * should read it before launch and add anything its own policy requires (the company's registered details, how long
 * enquiries are kept). Anything new that the cookie notice covers raises CONSENT_VERSION (src/lib/consent.ts).
 */
export function PrivacyPage() {
  const { choice } = useConsent()
  useEffect(() => {
    document.title = 'Privacy · RTARIUM by HEMISPHERE ONE'
  }, [])
  const mail = SITE.contact.email
  const cookie = `_ga_${GA_ID.replace('G-', '')}`
  return (
    <section className="legal" aria-labelledby="page-title">
      <div className="legal__inner">
        <header className="legal__section">
          <h1 id="page-title" className="legal__title">
            Privacy
          </h1>
          <p className="legal__lede">
            This site is run by {SITE.by}. This page says what it collects, why, and how to change your mind. Questions
            go to <a href={`mailto:${mail}`}>{mail}</a>.
          </p>
        </header>

        <div className="legal__section">
          <h2>If you send an enquiry</h2>
          <p>
            The form asks for your name, email, area of interest and message, and, if you choose to give them, your phone
            number and company. We use them to reply to you. The enquiry is emailed to our team, you receive a
            confirmation, and a record is kept so it is not lost.
          </p>
          <p>
            Before an enquiry is accepted, Cloudflare Turnstile checks that a person is sending it, and your network
            address is used to limit how many enquiries one address can send in a minute.
          </p>
        </div>

        <div className="legal__section">
          <h2>Hosting</h2>
          <p>
            The site is served by Cloudflare, which handles the requests your browser makes in order to deliver and protect
            the pages.
          </p>
        </div>

        <div className="legal__section">
          <h2>Analytics and advertising, only if you accept</h2>
          <p>
            The cookie notice asks once, for both of the uses below. If you decline, or do not answer, neither Google
            Analytics nor the Meta Pixel is loaded, and nothing is sent to Google or Meta.
          </p>
        </div>

        <div className="legal__section">
          <h2>Analytics (Google)</h2>
          <p>
            If you accept, we use Google Analytics to count visits and see which pages and sections are read and for how
            long, which links and buttons are used, how far people get through the enquiry form (the step reached, never what
            is typed), when a page or a script fails, how people arrive, and the kind of device and browser they use, so we
            can improve the site. It sets two cookies,{' '}
            <code>_ga</code> and <code>{cookie}</code>. We do not send what you type into the enquiry form, or your name or
            email address.
          </p>
        </div>

        <div className="legal__section">
          <h2>Advertising measurement (Meta)</h2>
          <p>
            If you accept, we use the Meta Pixel, from Meta Platforms, to measure the adverts we run on Facebook and
            Instagram and to show them to people likely to be interested. It tells Meta which pages of this site you
            open, which of our application pages you view (and which area they belong to), when you use our email
            link, when you start the enquiry form and when an enquiry is sent (with the area of interest you chose).
            Your browser also sends Meta what it sends any site: the page address, the page you came from, your
            network address and the kind of device and browser. It sets two cookies, <code>_fbp</code> and, if you
            arrive from one of our adverts, <code>_fbc</code>, kept for up to 90 days.
          </p>
          <p>
            We never send Meta your name, email address, phone number, company or message, not even in coded form. Meta
            may combine what it receives with what it knows from your use of its own services and use it for its own
            purposes, including advertising, as its{' '}
            <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noreferrer">
              privacy policy
            </a>{' '}
            explains. You can control the adverts Meta shows you in your{' '}
            <a href="https://www.facebook.com/adpreferences/" target="_blank" rel="noreferrer">
              Meta ad preferences
            </a>
            , and about interest-based advertising in general at{' '}
            <a href="https://youronlinechoices.eu/" target="_blank" rel="noreferrer">
              youronlinechoices.eu
            </a>{' '}
            or{' '}
            <a href="https://optout.aboutads.info/" target="_blank" rel="noreferrer">
              aboutads.info
            </a>
            .
          </p>
        </div>

        <div className="legal__section">
          <h2>Changing your mind</h2>
          <p>
            You can change your answer at any time, here or under Cookie settings at the foot of every page.
            Withdrawing stops Google Analytics and the Meta Pixel at once and removes the cookies they set in your
            browser. It does not undo what was sent before.
          </p>
          <p>
            Your answer is kept in your browser only, with the day you give it.{' '}
            {choice ? `At the moment it is: ${choice === 'granted' ? 'accepted' : 'declined'}.` : 'None has been given yet.'} When
            this notice changes to cover something new, you are asked again.
          </p>
          <button type="button" className="pill pill--solid legal__button" onClick={openConsentSettings}>
            Change my choice
          </button>
        </div>

        <div className="legal__section">
          <h2>Your rights</h2>
          <p>
            You can ask us what we hold about you, to correct it, or to delete it, by writing to{' '}
            <a href={`mailto:${mail}`}>{mail}</a>. You may also complain to your local data protection authority.
          </p>
        </div>

        <p className="legal__updated">Last updated 7 December 2026.</p>
      </div>
    </section>
  )
}
