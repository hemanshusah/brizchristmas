import { useMotionPref } from '../lib/motionPref'

export function MotionToggle() {
  const { motionOn, setMotionOn } = useMotionPref()
  return (
    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={motionOn}
        onChange={(e) => setMotionOn(e.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 rounded-full bg-muted/40 transition-colors peer-checked:bg-blue peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ice after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5 dark:peer-checked:bg-[#2d5bd0]"
      />
      <span>Snow and motion</span>
    </label>
  )
}
