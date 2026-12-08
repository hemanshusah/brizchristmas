import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { MotionConfig } from 'motion/react'

const KEY = 'briz.motion'
const SNOW_KEY = 'briz.snow'

export type SnowLevel = 'light' | 'snowy' | 'blizzard'
export const SNOW_LEVELS: { v: SnowLevel; label: string }[] = [
  { v: 'light', label: 'Light' },
  { v: 'snowy', label: 'Snowy' },
  { v: 'blizzard', label: 'Blizzard' },
]

interface Pref {
  motionOn: boolean
  setMotionOn: (v: boolean) => void
  snowLevel: SnowLevel
  setSnowLevel: (v: SnowLevel) => void
}
const Ctx = createContext<Pref>({ motionOn: true, setMotionOn: () => {}, snowLevel: 'light', setSnowLevel: () => {} })

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* private mode */
  }
}

function useSystemReduced() {
  const q = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setReduced(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

/** Motion is on unless the system asks for reduced motion or the visitor turned it off (remembered). */
export function MotionPrefProvider({ children }: { children: ReactNode }) {
  const systemReduced = useSystemReduced()
  const [stored, setStored] = useState<string | null>(() => read(KEY))
  const [snowLevel, setLevel] = useState<SnowLevel>(() => {
    const v = read(SNOW_KEY)
    return v === 'snowy' || v === 'blizzard' ? v : 'light'
  })
  const motionOn = stored ? stored === 'on' : !systemReduced

  useEffect(() => {
    document.documentElement.classList.toggle('motion-off', !motionOn)
  }, [motionOn])

  const setMotionOn = (v: boolean) => {
    setStored(v ? 'on' : 'off')
    write(KEY, v ? 'on' : 'off')
  }
  const setSnowLevel = (v: SnowLevel) => {
    setLevel(v)
    write(SNOW_KEY, v)
  }

  return (
    <Ctx.Provider value={{ motionOn, setMotionOn, snowLevel, setSnowLevel }}>
      {/* With motion off, Motion drops transforms and keeps simple fades */}
      <MotionConfig reducedMotion={motionOn ? 'never' : 'always'}>{children}</MotionConfig>
    </Ctx.Provider>
  )
}

export const useMotionPref = () => useContext(Ctx)
