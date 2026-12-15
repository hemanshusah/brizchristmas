import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { MotionPrefProvider } from './lib/motionPref'
import RsvpPage from './pages/Rsvp'

// The dashboard is only for a handful of organisers; keep it out of the guests' bundle.
const Organiser = lazy(() => import('./pages/Organiser'))
// Games night: organiser console, print views, TV board and player pages.
const GamesConsole = lazy(() => import('./pages/games/Console'))
const GamesPrint = lazy(() => import('./pages/games/Print'))
const Scores = lazy(() => import('./pages/games/Scores'))
const Me = lazy(() => import('./pages/games/Me'))

const wait = (el: React.ReactNode) => <Suspense fallback={<p className="p-8 text-muted">Loading…</p>}>{el}</Suspense>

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
        <Route path="/masu/games" element={wait(<GamesConsole />)} />
        <Route path="/masu/games/print/:what" element={wait(<GamesPrint />)} />
        <Route path="/games" element={wait(<Scores />)} />
        <Route path="/scores" element={wait(<Scores />)} />
        <Route path="/me" element={wait(<Me />)} />
        <Route path="/me/:token" element={wait(<Me />)} />
        <Route path="*" element={<RsvpPage />} />
      </Routes>
    </MotionPrefProvider>
  )
}
