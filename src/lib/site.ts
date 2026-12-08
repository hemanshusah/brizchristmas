/** Public URL of the site, for share links and calendar descriptions. */
export function siteUrl() {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined
  if (configured) return configured
  return new URL(import.meta.env.BASE_URL, location.origin).toString()
}
