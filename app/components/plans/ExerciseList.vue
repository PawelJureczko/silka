<script setup lang="ts">
import { exerciseAnimation, exerciseThumbnail } from '~/domain/exercise-animations'
import type { CatalogExercise } from '~/services/plans'

defineProps<{ exercises: CatalogExercise[], selectable: boolean }>()
const emit = defineEmits<{ select: [exercise: CatalogExercise] }>()
const conventions: Record<string, string> = { total: 'kg łącznie', per_hand: 'kg na rękę', bodyweight: 'masa ciała', assistance: 'kg asysty' }
const animated = ref<{ name: string, src: string } | null>(null)

function play(exercise: CatalogExercise) {
  const src = exerciseAnimation(exercise.id)
  if (src) animated.value = { name: exercise.name, src }
}
</script>

<template>
  <ul class="divide-y divide-white/10">
    <li
      v-for="exercise in exercises"
      :key="exercise.id"
    >
      <div
        class="flex items-center"
        :class="selectable ? 'gap-1 pt-2' : 'gap-4 pt-4'"
      >
        <button
          v-if="exerciseThumbnail(exercise.id)"
          type="button"
          class="relative size-14 shrink-0 overflow-hidden rounded-md border border-white/10 bg-[#2a2a2d] hover:border-secondary"
          :aria-label="`Animacja: ${exercise.name}`"
          aria-haspopup="dialog"
          @click="play(exercise)"
        >
          <img
            :src="exerciseThumbnail(exercise.id)!"
            alt=""
            width="56"
            height="56"
            loading="lazy"
            decoding="async"
            class="size-full object-cover"
          />
          <span
            class="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-accent text-background [&>svg]:size-3"
            aria-hidden="true"
          ><UiAppIcon name="play" /></span>
        </button>
        <span
          v-else
          class="grid size-14 shrink-0 place-items-center rounded-md border border-white/10 bg-interactive text-secondary"
          aria-hidden="true"
        ><UiAppIcon name="dumbbell" /></span>
        <component
          :is="selectable ? 'button' : 'div'"
          :type="selectable ? 'button' : undefined"
          class="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-4 text-left"
          :class="selectable ? 'rounded-md px-3 py-2 hover:bg-interactive active:bg-interactive' : ''"
          @click="selectable && emit('select', exercise)"
        >
          <span class="min-w-0 break-words">
            <span class="block font-medium">{{ exercise.name }}</span>
            <span class="mt-1 block text-sm leading-relaxed text-secondary">{{ exercise.equipment }} · {{ exercise.muscle_group }} · {{ conventions[exercise.weight_convention] }}</span>
          </span>
          <span
            v-if="selectable"
            class="text-xl text-accent"
            aria-hidden="true"
          >+</span>
        </component>
      </div>
      <ExercisesGuide
        :name="exercise.name"
        :exercise-id="exercise.id"
        :override="exercise"
        :class="selectable ? 'px-3 pb-2' : 'pb-2'"
      />
    </li>
  </ul>
  <ExercisesAnimationDialog
    v-if="animated"
    :name="animated.name"
    :src="animated.src"
    @close="animated = null"
  />
</template>
