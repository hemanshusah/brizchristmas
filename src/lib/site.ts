/** Public URL of the site, for share links and calendar descriptions. */
export function siteUrl() {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined
  if (configured) return configured
  return new URL(import.meta.env.BASE_URL, location.origin).toString()
}

/** Where guests open the games. Running locally, links still point at the live Vercel site, so cards printed from here work. */
const LIVE_SITE = 'https://brizchristmas.vercel.app/'
export function gamesUrl(path = 'me') {
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.hostname.endsWith('.local')
  const base = local ? LIVE_SITE : new URL(import.meta.env.BASE_URL, location.origin).toString()
  return new URL(path, base).toString()
}
/** The same link without https://, for printing and the TV. */
export const gamesUrlShort = (path = 'me') => gamesUrl(path).replace(/^https?:\/\//, '').replace(/\/$/, '')
