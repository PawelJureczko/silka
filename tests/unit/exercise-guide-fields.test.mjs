import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guideUrlSchema, exerciseGuideFields } from '../../shared/schemas/exercise-guide.ts'

test('link w atlasie musi być poprawnym HTTPS bez danych logowania', () => {
  for (const url of ['https://example.test/guide', ' https://example.test/watch?v=test#start ']) {
    assert.equal(guideUrlSchema.safeParse(url).success, true)
  }
  for (const url of ['javascript:alert(1)', 'http://example.test', 'https://user@example.test', 'https://example.test\\@other.test', 'https://example.test:99999', 'https://example.test/niewłaściwa spacja']) {
    assert.equal(guideUrlSchema.safeParse(url).success, false, url)
  }
})

test('instrukcję i link można wyczyścić, a instrukcja ma limit', () => {
  assert.deepEqual(exerciseGuideFields.parse({ instructions: ' Krótka instrukcja. ', guide_url: null }), { instructions: 'Krótka instrukcja.', guide_url: null })
  assert.equal(exerciseGuideFields.safeParse({ instructions: 'x'.repeat(2001), guide_url: null }).success, false)
  assert.equal(exerciseGuideFields.safeParse({ instructions: null, guide_url: null }).success, true)
})
