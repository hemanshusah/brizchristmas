export type Status = 'yes' | 'maybe' | 'no'
export type Food = 'veg' | 'nonveg' | 'vegan'
export type Spend = '500-1000' | '1000-1500' | '1500-2000'

export interface EventSettings {
  id: number
  starts_at: string
  ends_at: string
  rsvp_deadline: string
  rsvp_open: boolean
  venue_name: string | null
  venue_area: string | null
  venue_map_url: string | null
  photos_url: string | null
  updated_at: string
}

/** Public guest-list row (table rsvps). */
export interface Rsvp {
  user_id: string
  name: string
  team: string | null
  status: Status
  food: Food | null
  plus_one: boolean
  plus_name: string | null
  plus_food: Food | null
  song: string | null
  photo_ok: boolean
  created_at: string
  updated_at: string
}

/** Private row (table rsvp_private): only the guest and organisers can read it. */
export interface RsvpPrivate {
  user_id: string
  spend_range: Spend | null
  note: string | null
  updated_at: string
}

/** What the public page sees for each reply: enough to count, nothing to identify. */
export type SummaryRow = Pick<Rsvp, 'status' | 'plus_one' | 'food' | 'plus_food'>

export type RsvpInput = Omit<Rsvp, 'user_id' | 'created_at' | 'updated_at'>
export type PrivateInput = Pick<RsvpPrivate, 'spend_range' | 'note'>

export type OrganiserRow = Rsvp & { rsvp_private: RsvpPrivate | null }

export const FOOD_LABEL: Record<Food, string> = { veg: 'Vegetarian', nonveg: 'Non-veg', vegan: 'Vegan' }
export const STATUS_LABEL: Record<Status, string> = { yes: 'Coming', maybe: 'Maybe', no: "Can't make it" }
export const SPEND_LABEL: Record<Spend, string> = {
  '500-1000': 'Rs 500 to 1,000',
  '1000-1500': 'Rs 1,000 to 1,500',
  '1500-2000': 'Rs 1,500 to 2,000',
}

/** Defaults matching the migration, used until the event row loads. */
export const DEFAULT_EVENT: EventSettings = {
  id: 1,
  starts_at: '2026-12-18T18:00:00+05:45',
  ends_at: '2026-12-18T21:30:00+05:45',
  rsvp_deadline: '2026-12-15T23:59:00+05:45',
  rsvp_open: true,
  venue_name: null,
  venue_area: null,
  venue_map_url: null,
  photos_url: null,
  updated_at: '2026-12-08T00:00:00Z',
}
