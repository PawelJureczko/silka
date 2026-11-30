import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { exerciseAnimation, exerciseAnimationIds, exerciseThumbnail } from '../../app/domain/exercise-animations.ts'

test('animacje: lista odpowiada plikom w public/gifs', async () => {
  const files = (await readdir(new URL('../../public/gifs/', import.meta.url))).filter(name => name.endsWith('.gif')).map(name => name.slice(0, -4)).sort()
  assert.deepEqual([...exerciseAnimationIds].sort(), files)
})

test('animacje: adres powstaje tylko dla znanego ID ćwiczenia', () => {
  assert.equal(exerciseAnimation('10000000-0000-4000-8000-000000000001'), '/gifs/10000000-0000-4000-8000-000000000001.gif')
  for (const id of ['00000000-0000-4000-8000-000000000000', '../index', '', null, undefined]) assert.equal(exerciseAnimation(id), null)
})

test('animacje: każda animacja ma miniaturę do katalogu', async () => {
  const thumbs = (await readdir(new URL('../../public/gifs/thumbs/', import.meta.url))).filter(name => name.endsWith('.webp')).map(name => name.slice(0, -5)).sort()
  assert.deepEqual(thumbs, [...exerciseAnimationIds].sort())
  assert.equal(exerciseThumbnail('10000000-0000-4000-8000-000000000001'), '/gifs/thumbs/10000000-0000-4000-8000-000000000001.webp')
  assert.equal(exerciseThumbnail('00000000-0000-4000-8000-000000000000'), null)
})
