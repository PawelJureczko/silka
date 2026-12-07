<script setup lang="ts">
import type { CatalogExercise } from '~/services/plans'

defineProps<{ suggestions: { reason: string, exercises: readonly CatalogExercise[] } | null }>()
defineEmits<{ select: [exercise: CatalogExercise] }>()
</script>

<template>
  <section
    class="space-y-2 rounded-lg border border-accent/25 bg-accent/5 p-3"
    aria-label="Polecane zamienniki"
  >
    <h3 class="font-semibold text-accent">
      Polecane zamienniki
    </h3>
    <template v-if="suggestions">
      <p class="text-sm text-secondary">
        {{ suggestions.reason }}
      </p>
      <ul class="space-y-2">
        <li
          v-for="exercise in suggestions.exercises"
          :key="exercise.id"
        >
          <button
            type="button"
            class="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-white/15 bg-interactive px-3 py-2 text-left text-sm hover:border-accent/60"
            @click="$emit('select', exercise)"
          >
            <span class="min-w-0">
              <span class="block break-words font-medium">{{ exercise.name }}</span>
              <span class="block text-xs text-secondary">{{ exercise.equipment }}</span>
            </span>
            <span
              class="shrink-0 text-accent"
              aria-hidden="true"
            >→</span>
          </button>
        </li>
      </ul>
    </template>
    <p
      v-else
      class="text-sm text-secondary"
    >
      Brak dopasowanego zamiennika. Nadal możesz wybrać inne ćwiczenie z katalogu.
    </p>
  </section>
</template>
