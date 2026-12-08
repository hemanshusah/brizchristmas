import { CONTENT } from '../content'
import { GiftIcon, CameraIcon, MicIcon, QuizIcon, TrophyIcon } from './Icons'
import { Reveal } from './Reveal'

const ITEMS = [
  { Icon: QuizIcon, title: 'Christmas & Briz quiz', text: 'Icebreaker first, then a quiz with prizes' },
  { Icon: TrophyIcon, title: 'Briz Awards', text: 'Silly titles, proudly earned' },
  { Icon: GiftIcon, title: 'A little surprise', text: 'Plus games and activities. No spoilers!' },
  { Icon: CameraIcon, title: 'Photo corner', text: 'Group photo and a short reel' },
  { Icon: MicIcon, title: 'Antakshari', text: 'Or karaoke, if you dare' },
]

export function ExpectStrip() {
  return (
    <section aria-labelledby="expect-heading" className="mx-auto max-w-[1180px] px-5 pt-14 sm:px-8">
      <Reveal>
        <h2 id="expect-heading" className="text-[30px] sm:text-[34px]">What to expect</h2>
      </Reveal>
      <ul className="mt-5 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
        {ITEMS.map(({ Icon, title, text }, i) => (
          <Reveal as="li" key={title} delay={i * 0.08} className={`card p-4 ${i === 4 ? 'col-span-2 sm:col-span-1' : ''}`}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue/10 text-blue dark:bg-ice/10 dark:text-ice">
              <Icon className="h-6 w-6" />
            </span>
            <h3 className="mt-3 font-display text-[20px]">{title}</h3>
            <p className="mt-1 text-[14px] text-muted">{text}</p>
          </Reveal>
        ))}
      </ul>
      <Reveal delay={0.2}>
        <p className="mt-4 text-[14px] text-muted">📸 {CONTENT.photoLine}</p>
      </Reveal>
    </section>
  )
}
