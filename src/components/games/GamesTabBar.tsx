import { Link, useLocation } from 'react-router'
import { motion } from 'motion/react'

/**
 * Phone navigation between the two public games pages: a floating tab bar at the bottom,
 * within thumb reach and clear of the iPhone home indicator. Sits below the mission nudge
 * (z-60) and the Christmas card reveal (z-50), so those still cover it while open.
 */
export function GamesTabBar() {
  const { pathname } = useLocation()
  const onMe = pathname === '/me' || pathname.startsWith('/me/')
  const tabs = [
    { to: '/me', label: 'My score', active: onMe, icon: <StarIcon /> },
    { to: '/games', label: 'Leaderboard', active: !onMe, icon: <TrophyIcon /> },
  ]
  return (
    <nav aria-label="Games" className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto grid max-w-[380px] grid-cols-2 gap-1 rounded-full border border-white/15 bg-[#0a1a4d]/85 p-1.5 shadow-[0_10px_30px_rgba(2,8,30,.55)] backdrop-blur-md">
        {tabs.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            aria-current={t.active ? 'page' : undefined}
            onClick={() => { if (!t.active) window.scrollTo({ top: 0 }) }}
            className={`relative flex min-h-[46px] items-center justify-center gap-2 rounded-full text-[15px] font-medium no-underline transition-colors ${t.active ? 'text-[#0d2c86]' : 'text-ice hover:text-white'}`}
          >
            {t.active && (
              <motion.span layoutId="games-tab" className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,.25)]"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            <span className="relative flex items-center gap-2">{t.icon}{t.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
      <path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z" />
    </svg>
  )
}

function TrophyIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 4h10v5a5 5 0 0 1-10 0z M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11 M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11 M12 14v3.5 M8.5 20.5h7 M9.5 20.5c0-1.7 1-3 2.5-3s2.5 1.3 2.5 3" />
    </svg>
  )
}
