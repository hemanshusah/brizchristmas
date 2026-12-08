import type { Backend } from './backend'

let instance: Promise<Backend | null> | null = null

/**
 * Resolves to the data backend, or null if Supabase is not configured.
 * Loaded as a separate chunk so the invitation paints before the Supabase client downloads.
 */
export function getBackend(): Promise<Backend | null> {
  if (!instance) {
    instance =
      import.meta.env.VITE_DEMO === 'true'
        ? import('./demoBackend').then((m) => m.demoBackend())
        : Promise.all([import('./supabase'), import('./supabaseBackend')]).then(([s, b]) =>
            s.supabase ? b.supabaseBackend(s.supabase) : null,
          )
  }
  return instance
}
