/* Helpers for the personal Christmas cards: shrinking photos and matching files to RSVP names. */

const MAX_SIDE = 1100
const MAX_CHARS = 690_000 // the database allows 700k characters per photo

/** Shrinks an image file to at most 1100 px and returns it as a data URL (WebP keeps the transparent cut-out). */
export async function fileToCardPhoto(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file)
  for (const side of [MAX_SIDE, 900, 720]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k)
    c.height = Math.round(bmp.height * k)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    let url = c.toDataURL('image/webp', 0.88)
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png') // browsers without WebP encoding
    if (url.length <= MAX_CHARS) return url
  }
  throw new Error('That photo is too large even after shrinking it.')
}

export const normName = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\.[a-z0-9]+$/, '').replace(/[^a-z]+/g, ' ').trim()

/**
 * Finds the person a file or pasted name belongs to: exact full name first, then a unique
 * first name, then a unique name that starts with what was given. Returns null if unsure.
 */
export function matchPerson<T extends { name: string }>(label: string, people: T[]): T | null {
  const n = normName(label)
  if (!n) return null
  const exact = people.filter((p) => normName(p.name) === n)
  if (exact.length === 1) return exact[0]
  const first = n.split(' ')[0]
  const byFirst = people.filter((p) => normName(p.name).split(' ')[0] === first)
  if (byFirst.length === 1) return byFirst[0]
  const starts = people.filter((p) => normName(p.name).startsWith(n))
  return starts.length === 1 ? starts[0] : null
}
