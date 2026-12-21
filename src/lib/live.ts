/**
 * The only addresses whose visits are reported to Google Analytics and the ad platforms. Anywhere else (localhost, a
 * preview address) the same calls are logged to the console instead, so a test never reaches a real property or pixel.
 */
export const LIVE_HOSTS = ['rtarium.com', 'www.rtarium.com']
export const LIVE = typeof window !== 'undefined' && LIVE_HOSTS.includes(window.location.hostname)
