import { MotionToggle } from './MotionToggle'
import { SnowflakeIcon } from './Icons'
import { useMotionPref } from '../lib/motionPref'

export function Footer() {
  const { motionOn } = useMotionPref()
  return (
    <footer className="mx-auto mt-16 max-w-[1180px] border-t border-line px-5 py-8 text-[14px] text-muted sm:px-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-ink">
            <SnowflakeIcon className="h-5 w-5 text-blue dark:text-ice" /> Hosted with love by the Briz team
          </p>
          <p className="mt-1 max-w-xl">
            Only the organisers see who replied and what you told us. Everyone else just sees the headcount.
          </p>
          {motionOn && (
            <p className="mt-2 max-w-xl">
              ❄ Snow settles on cards and buttons; brush it off with your cursor or finger. Sweep along the snow at the bottom of the screen to roll a snowball, then click it to break it.
            </p>
          )}
        </div>
        <MotionToggle />
      </div>
    </footer>
  )
}
