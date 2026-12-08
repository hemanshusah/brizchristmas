import type { Food, Rsvp } from './types'

export function tally(rows: Pick<Rsvp, 'status' | 'plus_one' | 'food' | 'plus_food'>[]) {
  let yes = 0, maybe = 0, no = 0, yesPlus = 0, maybePlus = 0
  const food: Record<Food, number> = { veg: 0, nonveg: 0, vegan: 0 }
  const foodMaybe: Record<Food, number> = { veg: 0, nonveg: 0, vegan: 0 }
  for (const r of rows) {
    if (r.status === 'no') {
      no++
      continue
    }
    const bucket = r.status === 'yes' ? food : foodMaybe
    if (r.status === 'yes') {
      yes++
      if (r.plus_one) yesPlus++
    } else {
      maybe++
      if (r.plus_one) maybePlus++
    }
    if (r.food) bucket[r.food]++
    if (r.plus_one && r.plus_food) bucket[r.plus_food]++
  }
  const comingPeople = yes + yesPlus
  const maybePeople = maybe + maybePlus
  return {
    yes, maybe, no,
    plusOnes: yesPlus + maybePlus,
    comingPeople,
    maybePeople,
    /** yes + their plus-ones + half of maybes and their plus-ones, rounded up */
    bookFor: comingPeople + Math.ceil(maybePeople / 2),
    food,
    foodMaybe,
  }
}
