// The site's security headers, written to dist/_headers after the build (Cloudflare serves every page and file with
// them; the API sets its own in worker/http.ts).
//
// Content-Security-Policy: the page may run only its own scripts, the inline scripts of index.html (allowed by their
// exact hash, worked out here from the built file, so editing one can never quietly break it), Cloudflare Turnstile,
// Cloudflare's own analytics beacon, Google Analytics, the Meta Pixel and the LinkedIn Insight Tag; it may talk only to
// itself, Turnstile and those four measurement services; nothing may frame it. The rest: no
// sniffing, no framing, no referrer beyond this site, no camera/microphone/location, HTTPS only.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const html = readFileSync(`${dist}index.html`, 'utf8')

// hashed as the browser reads them: its HTML parser turns every CRLF or lone CR into LF (a Windows checkout has CRLF)
// (JSON-LD is data, never run: it needs no hash)
const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].replace(/\r\n?/g, '\n'))
const hashes = inline.map((code) => `'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`)

const TURNSTILE = 'https://challenges.cloudflare.com'
// Google Analytics (src/lib/analytics.ts): its script, and the addresses it reports to and the pixel it falls back to.
// The script is only ever loaded after a visitor accepts, but the policy has to allow it for when they do.
const GA_SCRIPT = 'https://www.googletagmanager.com'
// (Google's tag reports to analytics.google.com itself as well as its subdomains: the bare host is listed too)
const GA_REPORT = 'https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://*.googletagmanager.com'
// The Meta Pixel (src/lib/meta.ts): its script and settings come from connect.facebook.net, and it reports to
// www.facebook.com (by request, or as an image). Likewise only ever loaded after a visitor accepts.
const META_SCRIPT = 'https://connect.facebook.net'
const META_REPORT = 'https://www.facebook.com'
// The LinkedIn Insight Tag (src/lib/linkedin.ts): its script from snap.licdn.com, its reports to px.ads.linkedin.com and
// the same report again to px4.ads.linkedin.com, its IPv6 address (both on LinkedIn's list of the tag's domains,
// linkedin.com/help/lms/answer/a425696). Likewise only ever loaded after a visitor accepts.
const LINKEDIN_SCRIPT = 'https://snap.licdn.com'
const LINKEDIN_REPORT = 'https://px.ads.linkedin.com https://px4.ads.linkedin.com'
const csp = [
  "default-src 'self'",
  `script-src 'self' ${hashes.join(' ')} ${TURNSTILE} https://static.cloudflareinsights.com ${GA_SCRIPT} ${META_SCRIPT} ${LINKEDIN_SCRIPT}`.replace(/\s+/g, ' '),
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com ${META_REPORT} ${LINKEDIN_REPORT}`,
  "font-src 'self' data:",
  "media-src 'self' blob:",
  `connect-src 'self' ${TURNSTILE} https://cloudflareinsights.com ${GA_REPORT} ${META_SCRIPT} ${META_REPORT} ${LINKEDIN_REPORT}`,
  `frame-src ${TURNSTILE}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ')

const headers = [
  '/*',
  `  Content-Security-Policy: ${csp}`,
  '  X-Content-Type-Options: nosniff',
  '  X-Frame-Options: DENY',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  '  Cross-Origin-Opener-Policy: same-origin',
  '  Strict-Transport-Security: max-age=31536000',
  '',
].join('\n')

writeFileSync(`${dist}_headers`, headers)
console.log(`headers: dist/_headers (${hashes.length} inline script hash${hashes.length === 1 ? '' : 'es'})`)
