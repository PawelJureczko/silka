type CatalogEntry = { id: string, name: string, equipment: string, archived_at: string | null }
type CurrentExercise = { id: string, name: string, equipment: string }

// Each row shares a movement and training role. Names separated by "|" are
// catalog aliases for the same variant, not additional recommendations.
const families = [
  ['Poziome wyciskanie na klatkę', [
    'Wyciskanie sztangi leżąc', 'Wyciskanie hantli na ławce płaskiej|Wyciskanie hantli na ławce',
    'Wyciskanie na maszynie chest press', 'Wyciskanie na ławce płaskiej na maszynie Smitha', 'Pompki',
  ]],
  ['Wyciskanie na skosie dodatnim', ['Wyciskanie sztangi na ławce skośnej', 'Wyciskanie hantli na ławce skośnej']],
  ['Pompki na poręczach', ['Pompki na poręczach', 'Pompki na poręczach z asystą', 'Pompki na poręczach z dodatkowym ciężarem']],
  ['Rozpiętki na środkową część klatki', ['Rozpiętki na bramie', 'Rozpiętki na maszynie', 'Rozpiętki z hantlami']],
  ['Rozpiętki z akcentem na górę klatki', ['Rozpiętki z hantlami na ławce skośnej', 'Rozpiętki na bramie z dołu']],
  ['Pionowe przyciąganie na plecy', [
    'Ściąganie drążka wyciągu', 'Podciąganie z asystą', 'Podciąganie', 'Ściąganie drążka wyciągu neutralnym chwytem',
    'Ściąganie drążka górnego wyciągu podchwytem', 'Podciąganie podchwytem', 'Podciąganie z dodatkowym ciężarem',
    'Ściąganie wyciągu górnego jednorącz',
  ]],
  ['Wiosłowanie oburącz z podparciem klatki', ['Wiosłowanie T-bar z podparciem klatki', 'Wiosłowanie hantlami z podparciem klatki']],
  ['Wiosłowanie oburącz', ['Wiosłowanie siedząc na wyciągu', 'Wiosłowanie na maszynie', 'Wiosłowanie sztangą']],
  ['Wiosłowanie jednorącz', ['Wiosłowanie hantlą', 'Wiosłowanie jednorącz na wyciągu', 'Wiosłowanie na maszynie jednorącz']],
  ['Wyciskanie nad głowę', [
    'Wyciskanie nad głowę', 'Wyciskanie hantli nad głowę siedząc|Wyciskanie hantli nad głowę',
    'Wyciskanie na maszynie na barki', 'Wyciskanie hantli nad głowę stojąc', 'Arnoldki z hantlami',
  ]],
  ['Unoszenie ramion bokiem', ['Unoszenie hantli bokiem', 'Unoszenie ramion bokiem na maszynie', 'Unoszenie ramienia bokiem na wyciągu', 'Unoszenie hantli bokiem siedząc']],
  ['Unoszenie ramion w przód', ['Unoszenie hantli przed siebie', 'Unoszenie talerza przed siebie']],
  ['Odwrotne rozpiętki na tył barków', ['Odwrotne rozpiętki na maszynie', 'Odwrotne rozpiętki z hantlami', 'Odwrotne rozpiętki na bramie']],
  ['Unoszenie barków', ['Szrugsy z hantlami', 'Szrugsy ze sztangą']],
  ['Uginanie ramion na biceps', [
    'Uginanie ramion z hantlami', 'Uginanie ramion na wyciągu', 'Uginanie ramion ze sztangą łamaną',
    'Uginanie ramion ze sztangą prostą', 'Uginanie ramion z hantlami siedząc', 'Uginanie ramion z hantlami na ławce skośnej',
  ]],
  ['Uginanie z podparciem ramienia', ['Uginanie ramion na modlitewniku z gryfem łamanym', 'Uginanie ramienia z hantlem w podporze o udo']],
  ['Uginanie chwytem młotkowym', ['Uginanie młotkowe z hantlami', 'Uginanie młotkowe z liną na wyciągu']],
  ['Prostowanie łokci z ramionami przy tułowiu', [
    'Prostowanie ramion na wyciągu', 'Prostowanie ramion z prostym drążkiem na wyciągu', 'Prostowanie ramienia z hantlem w opadzie',
  ]],
  ['Prostowanie łokci nad głową', ['Prostowanie ramion z liną nad głową na wyciągu', 'Prostowanie ramion z hantlem zza głowy', 'Prostowanie ramion z talerzem zza głowy']],
  ['Wyciskanie francuskie leżąc', ['Wyciskanie francuskie hantli leżąc', 'Wyciskanie francuskie sztangi łamanej leżąc']],
  ['Obunóż: przysiad lub wypychanie', [
    'Hack przysiad', 'Wypychanie na suwnicy', 'Przysiad na maszynie Smitha', 'Przysiad ze sztangą',
    'Przysiad goblet', 'Przysiad przedni ze sztangą', 'Przysiad sumo z hantlem',
  ]],
  ['Jednonóż: wariant przysiadu lub wykroku', [
    'Przysiad bułgarski z hantlami', 'Przysiad bułgarski na maszynie Smitha', 'Zakroki z hantlami', 'Wykroki chodzone z hantlami',
    'Wejścia na podest z hantlami', 'Wyciskanie jedną nogą na suwnicy',
  ]],
  ['Martwy ciąg z podłogi', ['Martwy ciąg', 'Martwy ciąg sumo']],
  ['Rumuński martwy ciąg', ['Martwy ciąg rumuński ze sztangą', 'Martwy ciąg rumuński z hantlami']],
  ['Zgięcie kolan na tył uda', ['Uginanie nóg leżąc na maszynie|Uginanie nóg na maszynie', 'Uginanie nóg siedząc na maszynie']],
  ['Izolowane prostowanie kolan', ['Prostowanie nóg na maszynie', 'Prostowanie jednej nogi na maszynie']],
  ['Unoszenie bioder na pośladki', ['Hip thrust', 'Hip thrust na maszynie', 'Hip thrust z hantlem', 'Glute bridge ze sztangą']],
  ['Prostowanie biodra jednonóż', ['Prostowanie nogi w tył na wyciągu', 'Prostowanie nogi w tył na maszynie']],
  ['Wspięcia bez mocnego zgięcia kolan', ['Wspięcia na palce stojąc na maszynie|Wspięcia na palce', 'Wspięcia na palce na suwnicy']],
  ['Wspięcia siedząc ze zgiętymi kolanami', ['Wspięcia na palce siedząc', 'Wspięcia na palce z hantlami']],
  ['Spięcia brzucha', ['Spięcia brzucha na wyciągu', 'Spięcia brzucha na maszynie', 'Spięcia brzucha']],
  ['Unoszenie nóg lub miednicy na brzuch', ['Odwrotne spięcia brzucha', 'Unoszenie kolan w zwisie', 'Unoszenie nóg w leżeniu']],
] as const

function key(name: string) {
  return name.trim().toLocaleLowerCase('pl').normalize('NFC').replace(/\s+/g, ' ')
}

const entries = families.map(([reason, variants]) => ({ reason, variants: variants.map(variant => variant.split('|').map(key)) }))
const match = new Map(entries.flatMap(family => family.variants.flatMap((names, index) => names.map(name => [name, { family, index }] as const))))

export function exerciseSubstitutes<T extends CatalogEntry>(current: CurrentExercise, catalog: readonly T[]) {
  const active = catalog.filter(exercise => !exercise.archived_at)
  const source = active.find(exercise => exercise.id === current.id) ?? current
  const mapping = match.get(key(source.name))
  if (!mapping) return null

  const { family, index } = mapping
  const available = new Map<string, T>()
  for (const exercise of active) {
    if (exercise.id === current.id) continue
    const name = key(exercise.name)
    const previous = available.get(name)
    if (!previous || exercise.id < previous.id) available.set(name, exercise)
  }
  const equipmentKey = (name: string) => key(name).replace(/i ławka/g, '').trim().replace(/^hantel$/, 'hantle')
  const candidates = family.variants
    .flatMap((names, variantIndex) => {
      if (variantIndex === index) return []
      const exercise = names.map(name => available.get(name)).find(item => item !== undefined)
      return exercise ? [exercise] : []
    })
    .sort((a, b) => Number(equipmentKey(a.equipment) === equipmentKey(source.equipment)) - Number(equipmentKey(b.equipment) === equipmentKey(source.equipment)))
  return candidates.length ? { reason: family.reason, exercises: candidates.slice(0, 3) } : null
}
