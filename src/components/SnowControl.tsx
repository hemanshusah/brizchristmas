import { SNOW_LEVELS, useMotionPref } from '../lib/motionPref'
import { SnowflakeIcon } from './Icons'

/** Small, quiet snowfall picker that sits in the top corner of the hero. Hidden when motion is off. */
export function SnowControl({ className = '' }: { className?: string }) {
  const { motionOn, snowLevel, setSnowLevel } = useMotionPref()
  if (!motionOn) return null
  return (
    <fieldset className={`m-0 flex items-center gap-1 rounded-full border-0 bg-white/8 p-1 text-white/80 ring-1 ring-white/15 backdrop-blur-sm ${className}`}>
      <legend className="sr-only">Snowfall</legend>
      <SnowflakeIcon className="mx-1.5 h-3.5 w-3.5 text-ice/80" aria-hidden="true" />
      {SNOW_LEVELS.map((o) => (
        <label key={o.v} className="snow-seg">
          <input type="radio" name="snow-level" value={o.v} checked={snowLevel === o.v} onChange={() => setSnowLevel(o.v)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  )
}
