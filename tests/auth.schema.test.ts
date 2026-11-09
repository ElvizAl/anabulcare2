import assert from 'node:assert/strict'
import test from 'node:test'
import {
  loginSchema,
  registerSchema,
  signUpSchema,
} from '../src/modules/auth/auth.schema.ts'

const credentials = {
  name: 'Cat Parent',
  email: 'parent@example.com',
  password: 'KucingSehat123',
}

test('registration normalizes identity and never accepts a caller-supplied role', () => {
  const result = signUpSchema.parse({
    ...credentials,
    name: '  Cat Parent  ',
    email: '  PARENT@EXAMPLE.COM  ',
    role: 'ADMIN',
  })
  assert.equal(result.name, 'Cat Parent')
  assert.equal(result.email, 'parent@example.com')
  assert.equal('role' in result, false)
})

test('registration requires matching confirmation and strong passwords', () => {
  const mismatch = registerSchema.safeParse({
    ...credentials,
    confirmPassword: 'Different123',
  })
  assert.equal(mismatch.success, false)
  assert.deepEqual(mismatch.error.issues[0].path, ['confirmPassword'])
  for (const password of [
    'Short1',
    'lowercase123',
    'UPPERCASE123',
    'NoNumbersHere',
    'Aa1' + 'x'.repeat(126),
  ]) {
    assert.equal(
      signUpSchema.safeParse({ ...credentials, password }).success,
      false,
    )
  }
  assert.equal(
    registerSchema.safeParse({
      ...credentials,
      confirmPassword: credentials.password,
    }).success,
    true,
  )
})

test('login normalizes email and preserves the exact password', () => {
  const result = loginSchema.parse({
    email: '  PARENT@EXAMPLE.COM ',
    password: ' password with spaces ',
  })
  assert.equal(result.email, 'parent@example.com')
  assert.equal(result.password, ' password with spaces ')
})

test('invalid identities and empty credentials are rejected', () => {
  assert.equal(
    loginSchema.safeParse({ email: 'invalid', password: 'test' }).success,
    false,
  )
  assert.equal(
    loginSchema.safeParse({ email: credentials.email, password: '' }).success,
    false,
  )
  assert.equal(
    signUpSchema.safeParse({ ...credentials, name: '  a  ' }).success,
    false,
  )
})
