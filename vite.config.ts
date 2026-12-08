import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // On GitHub Pages without a custom domain the site lives at /<repo>/ (the deploy workflow sets VITE_BASE).
  const base = env.VITE_BASE || '/'
  // index.html uses %VITE_SITE_URL% for Open Graph tags and share links.
  // On Vercel, default to the project's production domain; locally, to the base path.
  if (!env.VITE_SITE_URL) {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
    process.env.VITE_SITE_URL = vercel ? `https://${vercel}/` : base
  }
  return { base, plugins: [react(), tailwindcss()] }
})
