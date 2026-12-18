// Unit tests for matching card photos and messages to RSVP names. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchPerson, normName } from '../src/lib/games/cards.ts'

const people = [{ name: 'Sumi Phuyal' }, { name: 'Madan Lamsal' }, { name: 'Dipesh Shrestha' }, { name: 'Dipika Rai' }, { name: 'Santosh K.C.' }]

test('file names and pasted names normalise the same way', () => {
  assert.equal(normName('Sumi-Phuyal.PNG'), 'sumi phuyal')
  assert.equal(normName('  Santosh K.C. '), 'santosh k c')
})

test('matches a full name, a unique first name, or a unique start', () => {
  assert.equal(matchPerson('sumi_phuyal.png', people)?.name, 'Sumi Phuyal')
  assert.equal(matchPerson('Madan.webp', people)?.name, 'Madan Lamsal')
  assert.equal(matchPerson('santosh', people)?.name, 'Santosh K.C.')
  assert.equal(matchPerson('Dipesh', people)?.name, 'Dipesh Shrestha')
})

test('returns nothing when the name is unknown or ambiguous', () => {
  assert.equal(matchPerson('Dip', people), null) // Dipesh or Dipika
  assert.equal(matchPerson('Yunesh', people), null)
  assert.equal(matchPerson('IMG_2041.jpg', people), null)
  assert.equal(matchPerson('', people), null)
})
