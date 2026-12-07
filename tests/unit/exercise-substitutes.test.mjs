import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exerciseSubstitutes } from '../../app/domain/exercise-substitutes.ts'

function exercise(id, name, equipment, archived_at = null) {
  return { id, name, equipment, archived_at }
}

test('zamienniki: wyciskanie poziome nie miesza się z rozpiętkami ani skosem', () => {
  const bench = exercise('1', 'Wyciskanie sztangi leżąc', 'Sztanga')
  const dumbbells = exercise('2', 'Wyciskanie hantli na ławce płaskiej', 'Hantle i ławka')
  const alias = exercise('3', 'Wyciskanie hantli na ławce', 'Hantle')
  const machine = exercise('4', 'Wyciskanie na maszynie chest press', 'Maszyna')
  const smith = exercise('5', 'Wyciskanie na ławce płaskiej na maszynie Smitha', 'Maszyna Smitha')
  const pushups = exercise('6', 'Pompki', 'Masa ciała')
  const fly = exercise('7', 'Rozpiętki na maszynie', 'Maszyna')
  const incline = exercise('8', 'Wyciskanie hantli na ławce skośnej', 'Hantle')
  const catalog = [fly, incline, pushups, smith, machine, alias, dumbbells, bench]
  assert.deepEqual(exerciseSubstitutes(bench, catalog), {
    reason: 'Poziome wyciskanie na klatkę',
    exercises: [dumbbells, machine, smith],
  })
  assert.deepEqual(exerciseSubstitutes(alias, [alias, dumbbells, machine])?.exercises, [machine])
})

test('zamienniki: wyciąg górny i podciąganie mają inny cel niż wiosłowanie', () => {
  const pulldown = exercise('1', 'Ściąganie drążka wyciągu', 'Wyciąg')
  const grip = exercise('2', 'Ściąganie drążka wyciągu neutralnym chwytem', 'Wyciąg')
  const assisted = exercise('3', 'Podciąganie z asystą', 'Maszyna')
  const row = exercise('4', 'Wiosłowanie siedząc na wyciągu', 'Wyciąg')
  const behindNeck = exercise('5', 'Ściąganie drążka górnego wyciągu za głowę', 'Wyciąg')
  assert.deepEqual(exerciseSubstitutes(pulldown, [grip, row, assisted, behindNeck])?.exercises, [assisted, grip])
})

test('zamienniki: suwnica i hack przysiad to nie izolowane prostowanie nóg', () => {
  const press = exercise('1', 'Wypychanie na suwnicy', 'Maszyna')
  const hack = exercise('2', 'Hack przysiad', 'Maszyna')
  const extension = exercise('3', 'Prostowanie nóg na maszynie', 'Maszyna')
  const oneLeg = exercise('4', 'Wyciskanie jedną nogą na suwnicy', 'Maszyna')
  const squat = exercise('5', 'Przysiad ze sztangą', 'Sztanga')
  assert.deepEqual(exerciseSubstitutes(press, [press, hack, extension, oneLeg, squat])?.exercises, [squat, hack])
})

test('zamienniki: brak pewnego dopasowania nie uruchamia zgadywania ani nie pokazuje archiwum', () => {
  const plank = exercise('1', 'Plank', 'Mata')
  const crunch = exercise('2', 'Spięcia brzucha', 'Mata')
  const original = exercise('3', '  UGINANIE NÓG   NA MASZYNIE  ', 'Maszyna')
  const duplicate = exercise('4', 'Uginanie nóg leżąc na maszynie', 'Maszyna')
  const archived = exercise('5', 'Uginanie nóg siedząc na maszynie', 'Maszyna', '2026-01-01')
  assert.equal(exerciseSubstitutes(plank, [crunch]), null)
  assert.equal(exerciseSubstitutes(original, [duplicate, archived]), null)
  assert.equal(exerciseSubstitutes({ ...crunch, name: 'Spięcia brzucha wariant specjalny' }, [crunch].map(row => ({ ...row, id: '6' }))), null)
})

test('zamienniki: korzystają z aktualnego wpisu, nie z nieaktualnej nazwy zapisanej w treningu', () => {
  const current = exercise('1', 'Stara nazwa', 'Sztanga')
  const catalogVersion = exercise('1', 'Szrugsy ze sztangą', 'Sztanga')
  const alternative = exercise('2', 'Szrugsy z hantlami', 'Hantle')
  assert.deepEqual(exerciseSubstitutes(current, [catalogVersion, alternative])?.exercises, [alternative])
})
