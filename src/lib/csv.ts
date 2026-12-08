import type { OrganiserRow } from './types'
import { FOOD_LABEL, SPEND_LABEL, STATUS_LABEL } from './types'
import { formatDateTime } from './time'

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  // Quote everything; double inner quotes. Guard against formula injection in spreadsheets.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}

export function rsvpsToCsv(rows: OrganiserRow[]) {
  const header = [
    'Name', 'Team', 'Status', 'Food', 'Plus-one', 'Plus-one name', 'Plus-one food',
    'Spend range', 'Song', 'Allergies / notes', 'Photo consent', 'Replied (Kathmandu)', 'Last updated (Kathmandu)',
  ]
  const body = rows.map((r) => [
    r.name, r.team, STATUS_LABEL[r.status], r.food ? FOOD_LABEL[r.food] : '',
    r.plus_one ? 'Yes' : 'No', r.plus_name, r.plus_food ? FOOD_LABEL[r.plus_food] : '',
    r.rsvp_private?.spend_range ? SPEND_LABEL[r.rsvp_private.spend_range] : '',
    r.song, r.rsvp_private?.note, r.photo_ok ? 'Yes' : 'No',
    formatDateTime(r.created_at), formatDateTime(r.updated_at),
  ])
  // UTF-8 BOM so Excel reads Nepali (Devanagari) names correctly; CRLF line endings.
  return '\uFEFF' + [header, ...body].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function downloadCsv(rows: OrganiserRow[]) {
  const blob = new Blob([rsvpsToCsv(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `briz-christmas-rsvps-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
