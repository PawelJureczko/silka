<script setup lang="ts">
import type { Workout, WorkoutSet, PreviousSets, NextLoadDecision } from '#shared/schemas/workouts'
import type { ExerciseGuideFields } from '#shared/schemas/exercise-guide'
import { nextWorkoutSet, previousRestSets } from '~/domain/workout-focus'

const props = defineProps<{ session: Workout, previous: PreviousSets, editable: boolean, decisionEditable: boolean, busy: boolean, guides?: Record<string, ExerciseGuideFields>, timezone?: string, loadOlderHistory: (exerciseId: string, before: string) => Promise<PreviousSets> }>()
defineEmits<{ change: [exerciseId: string, set: WorkoutSet], decision: [exerciseId: string, decision: NextLoadDecision], validity: [id: string, invalid: boolean], stop: [], extend: [], finish: [], list: [], replace: [exerciseId: string] }>()
const selectedId = defineModel<string | null>('selectedId', { default: null })
const selectionOpen = ref(false)
const historyOpen = ref(false)
const historyTrigger = useTemplateRef<HTMLButtonElement>('historyTrigger')
const target = computed(() => nextWorkoutSet(props.session, selectedId.value))
const completed = computed(() => props.session.exercises.reduce((sum, item) => sum + item.sets.filter(set => set.status === 'completed').length, 0))
const total = computed(() => props.session.exercises.reduce((sum, item) => sum + item.sets.length, 0))
const previousSet = computed(() => target.value ? props.previous.find(item => item.workoutExerciseId === target.value?.exercise.id)?.sets.find(set => set.position === target.value?.setIndex && set.setType === target.value?.set.setType) : undefined)
const latestHistory = computed(() => props.previous.find(item => item.workoutExerciseId === target.value?.exercise.id))
const history = computed(() => target.value ? previousRestSets(target.value.exercise, target.value.setIndex, props.previous) : null)
watch([() => target.value?.set.id, () => Boolean(props.session.restEndsAt)], () => {
  historyOpen.value = false
})
async function closeHistory() {
  historyOpen.value = false
  await nextTick()
  historyTrigger.value?.focus()
}
function choose(id: string) {
  selectedId.value = id
  selectionOpen.value = false
}
</script>

<template>
  <div class="workout-focus">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
      <p class="text-sm text-secondary">
        {{ completed }} / {{ total }} serii wykonanych
      </p>
      <UiBaseButton
        variant="secondary"
        :disabled="busy"
        @click="$emit('list')"
      >
        Wszystkie serie
      </UiBaseButton>
    </div>
    <template v-if="target">
      <p class="text-sm text-secondary">
        Ćwiczenie {{ target.exerciseIndex + 1 }} z {{ session.exercises.length }} · seria {{ target.setIndex + 1 }} z {{ target.exercise.sets.length }}
      </p>
      <h1 class="mt-3 text-[clamp(2rem,7vw,3.5rem)] leading-[1.08] font-extrabold tracking-tight">
        {{ target.exercise.name }}
      </h1>
      <p class="mt-3 text-sm text-secondary">
        {{ target.exercise.equipment }} · {{ ({ total: 'kg łącznie', per_hand: 'kg na rękę', bodyweight: 'masa ciała + dodatkowe kg', assistance: 'kg asysty' })[target.exercise.weightConvention] }}
      </p>
      <ExercisesGuide
        :name="target.exercise.name"
        :exercise-id="target.exercise.exerciseId"
        :override="guides?.[target.exercise.exerciseId]"
      />
      <WorkoutPreviousDecision :previous="previous.find(item => item.workoutExerciseId === target?.exercise.id)" />
      <button
        type="button"
        class="mt-2 min-h-11 text-sm text-secondary underline underline-offset-4"
        :disabled="!editable || busy"
        @click="$emit('replace', target.exercise.id)"
      >
        Zamienniki ćwiczenia
      </button>
      <details
        v-if="target.exercise.notes"
        class="mt-3"
      >
        <summary class="flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-4">
          Wskazówki do ćwiczenia
        </summary>
        <p class="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-secondary">
          {{ target.exercise.notes }}
        </p>
      </details>
      <div
        v-if="session.restEndsAt"
        class="py-6"
      >
        <section
          class="mb-5 space-y-2 border-t border-white/15 pt-4"
          aria-label="Serie z poprzedniego treningu"
        >
          <p
            v-if="history?.sets.length"
            class="text-sm font-semibold"
          >
            Serie z poprzedniego treningu
          </p>
          <WorkoutPreviousSetList
            v-if="history"
            :history="history"
            :convention="target.exercise.weightConvention"
            matching-label="Następna seria"
          />
        </section>
        <WorkoutRestTimer
          :ends-at="session.restEndsAt"
          :disabled="!editable || busy"
          expanded
          @stop="$emit('stop')"
          @extend="$emit('extend')"
        />
      </div>
      <div
        v-else
        class="pt-6"
      >
        <WorkoutSetRow
          :key="target.set.id"
          :set="target.set"
          :index="target.setIndex"
          :convention="target.exercise.weightConvention"
          :bodyweight="target.exercise.loadMode === 'bodyweight'"
          :disabled="!editable"
          :busy="busy"
          :previous="previousSet"
          focused
          @change="$emit('change', target.exercise.id, $event)"
          @validity="(invalid, id) => $emit('validity', id, invalid)"
        >
          <template
            v-if="history?.sets.length"
            #previous-action
          >
            <button
              ref="historyTrigger"
              type="button"
              class="min-h-11 shrink-0 text-sm font-medium text-accent underline underline-offset-4"
              aria-haspopup="dialog"
              @click="historyOpen = true"
            >
              Poprzedni trening
            </button>
          </template>
        </WorkoutSetRow>
      </div>
      <WorkoutLoadDecision
        :name="target.exercise.name"
        :value="target.exercise.nextLoadDecision"
        :disabled="!decisionEditable"
        :bodyweight="target.exercise.loadMode === 'bodyweight'"
        :assisted="target.exercise.loadMode === 'assisted'"
        @change="$emit('decision', target.exercise.id, $event)"
      />
      <UiBaseButton
        variant="secondary"
        class="mt-5 w-full"
        :disabled="busy"
        @click="selectionOpen = true"
      >
        Wybierz inne ćwiczenie
      </UiBaseButton>
    </template>
    <section
      v-else
      class="my-auto space-y-5 py-8"
    >
      <h1 class="text-4xl font-extrabold tracking-tight">
        Serie zapisane.
      </h1>
      <p class="text-secondary">
        Możesz przejrzeć wyniki, dodać serię albo przejść do podsumowania.
      </p>
      <UiBaseButton
        class="w-full"
        :disabled="!editable || busy"
        @click="$emit('finish')"
      >
        Zakończ i podsumuj trening
      </UiBaseButton>
    </section>
    <UiDialog
      v-if="historyOpen && target && latestHistory && history?.sets.length && !session.restEndsAt"
      title="Historia ćwiczenia"
      @close="closeHistory"
    >
      <WorkoutSetHistory
        :key="target.set.id"
        :exercise="target.exercise"
        :set-index="target.setIndex"
        :latest="latestHistory"
        :timezone="timezone"
        :load-older="loadOlderHistory"
      />
    </UiDialog>
    <UiDialog
      v-if="selectionOpen"
      title="Wybierz ćwiczenie"
      @close="selectionOpen = false"
    >
      <div class="space-y-3">
        <UiBaseButton
          v-for="(exercise, index) in session.exercises"
          :key="exercise.id"
          variant="secondary"
          class="w-full justify-start text-left"
          :disabled="!exercise.sets.some(set => set.status === 'pending')"
          @click="choose(exercise.sets.find(set => set.status === 'pending')!.id)"
        >
          {{ index + 1 }}. {{ exercise.name }}<span v-if="!exercise.sets.some(set => set.status === 'pending')"> · ukończone</span>
        </UiBaseButton>
      </div>
    </UiDialog>
  </div>
</template>
