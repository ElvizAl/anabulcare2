import assert from 'node:assert/strict'
import test from 'node:test'
import {
  catIdSchema,
  catProfileToday,
  catSchema,
} from '../src/modules/cats/cat.schema.ts'

const cat = {
  name: '  Mochi  ',
  gender: 'PEREMPUAN',
  birthDate: '',
  breed: '',
  vaccineStatus: 'TIDAK_VAKSIN',
  healthHistory: '',
}

test('minimal cat profile is accepted and client-supplied owner is discarded', () => {
  const parsed = catSchema.parse({
    ...cat,
    userId: 'another-user',
    id: 'another-cat',
  })
  assert.equal(parsed.name, 'Mochi')
  assert.equal('userId' in parsed, false)
  assert.equal('id' in parsed, false)
})

test('birth date rejects impossible dates and future dates', () => {
  for (const birthDate of [
    '2025-02-29',
    '2024-02-30',
    '2026-13-01',
    '0000-01-01',
    '2999-01-01',
    '09/11/2026',
  ]) {
    assert.equal(
      catSchema.safeParse({ ...cat, birthDate }).success,
      false,
      birthDate,
    )
  }
  assert.equal(
    catSchema.safeParse({ ...cat, birthDate: '2024-02-29' }).success,
    true,
  )
  assert.equal(
    catSchema.safeParse({ ...cat, birthDate: catProfileToday() }).success,
    true,
  )
})

test('birth date boundary uses the same Makassar date before and after UTC midnight', () => {
  assert.equal(catProfileToday(new Date('2026-11-08T16:01:00Z')), '2026-11-09')
  assert.equal(catProfileToday(new Date('2026-11-09T00:01:00Z')), '2026-11-09')
})

test('empty names, invalid enums, oversized notes, and empty identifiers are rejected', () => {
  assert.equal(catSchema.safeParse({ ...cat, name: '   ' }).success, false)
  assert.equal(
    catSchema.safeParse({ ...cat, gender: 'UNKNOWN' }).success,
    false,
  )
  assert.equal(
    catSchema.safeParse({ ...cat, vaccineStatus: 'UNKNOWN' }).success,
    false,
  )
  assert.equal(
    catSchema.safeParse({ ...cat, healthHistory: 'a'.repeat(5001) }).success,
    false,
  )
  assert.equal(catIdSchema.safeParse({ id: '   ' }).success, false)
})
