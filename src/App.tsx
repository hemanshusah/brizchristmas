import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { MotionPrefProvider } from './lib/motionPref'
import RsvpPage from './pages/Rsvp'

// The dashboard is only for a handful of organisers; keep it out of the guests' bundle.
const Organiser = lazy(() => import('./pages/Organiser'))

export default function App() {
  return (
    <MotionPrefProvider>
      <Routes>
        <Route path="/" element={<RsvpPage />} />
        <Route
          path="/masu"
          element={
            <Suspense fallback={<p className="p-8 text-muted">Loading dashboard…</p>}>
              <Organiser />
            </Suspense>
          }
        />
        <Route path="*" element={<RsvpPage />} />
      </Routes>
    </MotionPrefProvider>
  )
}
