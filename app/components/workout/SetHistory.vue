<script setup lang="ts">
import type { PreviousSets, WorkoutExercise } from '#shared/schemas/workouts'
import { previousRestSets } from '~/domain/workout-focus'

const props = defineProps<{
  exercise: WorkoutExercise
  setIndex: number
  latest: PreviousSets[number]
  timezone?: string
  loadOlder: (exerciseId: string, before: string) => Promise<PreviousSets>
}>()
const older = shallowRef<PreviousSets>([])
const index = ref(0)
const end = ref(false)
const loading = ref(false)
const error = ref(false)
const entries = computed(() => [props.latest, ...older.value])
const current = computed(() => entries.value[index.value] ?? props.latest)
const history = computed(() => previousRestSets(props.exercise, props.setIndex, [current.value]))
const date = computed(() => new Intl.DateTimeFormat('pl-PL', {
  dateStyle: 'long', timeZone: props.timezone ?? 'Europe/Warsaw',
}).format(new Date(current.value.startedAt)))
watch(() => props.latest.startedAt, () => {
  older.value = []
  index.value = 0
  end.value = false
  error.value = false
})

function goNewer() {
  error.value = false
  index.value--
}

async function goOlder() {
  if (loading.value) return
  error.value = false
  if (index.value + 1 < entries.value.length) {
    index.value++
    return
  }
  if (end.value) return

  const before = current.value.startedAt
  const latest = props.latest.startedAt
  loading.value = true
  try {
    const next = await props.loadOlder(props.exercise.id, before)
    if (latest !== props.latest.startedAt) return
    older.value = [...older.value, ...next]
    end.value = next.length < 2
    if (next.length) index.value++
  }
  catch {
    if (latest === props.latest.startedAt) error.value = true
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="space-y-3">
    <p class="font-medium">
      {{ exercise.name }}
    </p>
    <div
      class="flex items-center justify-between gap-2"
      role="group"
      aria-label="Wybór treningu"
    >
      <UiBaseButton
        class="min-h-11 min-w-11"
        variant="secondary"
        aria-label="Starszy trening"
        :disabled="loading || (end && index === entries.length - 1)"
        @click="goOlder"
      >
        <span aria-hidden="true">‹</span>
      </UiBaseButton>
      <time
        class="text-center text-sm font-medium"
        :datetime="current.startedAt"
        aria-live="polite"
      >{{ date }}</time>
      <UiBaseButton
        class="min-h-11 min-w-11"
        variant="secondary"
        aria-label="Nowszy trening"
        :disabled="loading || index === 0"
        @click="goNewer"
      >
        <span aria-hidden="true">›</span>
      </UiBaseButton>
    </div>
    <p
      v-if="loading || error || (end && index === entries.length - 1)"
      class="text-sm text-secondary"
      role="status"
    >
      {{ loading ? 'Wczytuję historię…' : error ? 'Nie udało się wczytać historii. Spróbuj ponownie.' : 'To najstarszy zapis tego ćwiczenia.' }}
    </p>
    <WorkoutPreviousSetList
      :history="history"
      :convention="exercise.weightConvention"
      matching-label="Odpowiednik bieżącej serii"
    />
  </div>
</template>
