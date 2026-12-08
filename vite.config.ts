import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // On GitHub Pages without a custom domain the site lives at /<repo>/ (the deploy workflow sets VITE_BASE).
  const base = env.VITE_BASE || '/'

  // Accept the names Vercel's Supabase integration (and Supabase's own quickstarts) use, so the
  // site works whichever way the variables were added. Public values only: never a secret or
  // service-role key.
  const pick = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v && v.trim())
  if (!env.VITE_SUPABASE_URL) {
    const url = pick('NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL')
    if (url) process.env.VITE_SUPABASE_URL = url
  }
  if (!env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    const key = pick(
      'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY',
    )
    if (key) process.env.VITE_SUPABASE_PUBLISHABLE_KEY = key
  }
  if (process.env.VERCEL && !process.env.VITE_SUPABASE_URL) {
    console.warn('\n⚠ VITE_SUPABASE_URL is not set: the site will build but cannot reach Supabase.\n')
  }
  // index.html uses %VITE_SITE_URL% for Open Graph tags and share links.
  // On Vercel, default to the project's production domain; locally, to the base path.
  if (!env.VITE_SITE_URL) {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
    process.env.VITE_SITE_URL = vercel ? `https://${vercel}/` : base
  }
  return { base, plugins: [react(), tailwindcss()] }
})
