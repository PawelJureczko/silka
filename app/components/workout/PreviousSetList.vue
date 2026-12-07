<script setup lang="ts">
import type { WorkoutExercise } from '#shared/schemas/workouts'
import { recordedSetLabel } from '~/domain/workout-focus'
import type { previousRestSets } from '~/domain/workout-focus'

defineProps<{
  history: ReturnType<typeof previousRestSets>
  convention: WorkoutExercise['weightConvention']
  matchingLabel: string
}>()
</script>

<template>
  <template v-if="history.sets.length">
    <ul class="divide-y divide-white/10">
      <li
        v-for="set in history.sets"
        :key="set.position"
        class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-2 py-2 text-sm tabular-nums"
        :class="set.position === history.matchingPosition ? 'bg-accent/10 font-semibold text-accent' : 'text-secondary'"
      >
        <span>
          Seria {{ set.position + 1 }}<span v-if="set.setType === 'warmup'"> · rozgrzewka</span>
          <span
            v-if="set.position === history.matchingPosition"
            class="block text-xs"
          >{{ matchingLabel }}</span>
        </span>
        <span>{{ recordedSetLabel(set, convention) }}</span>
      </li>
    </ul>
    <p
      v-if="history.matchingPosition === null"
      class="text-sm text-secondary"
    >
      W poprzednim treningu nie było odpowiednika dla tej serii.
    </p>
  </template>
  <p
    v-else
    class="text-sm text-secondary"
  >
    Brak zapisanych serii z poprzedniego treningu tego ćwiczenia.
  </p>
</template>
