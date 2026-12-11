<script setup lang="ts">
import type { PlanReplacementContext, WorkoutSet } from '#shared/schemas/workouts'
import { exerciseSchema } from '#shared/schemas/plans'
import type { CatalogExercise } from '~/services/plans'
import { fetchExerciseGuideOverrides } from '~/services/plans'
import type { ExerciseGuideFields } from '#shared/schemas/exercise-guide'
import { finishWorkout, workoutSummary } from '~/domain/workouts'
import { replaceWorkoutExercise } from '~/domain/workout-replacement'
import { signalNextSet } from '~/services/workout-feedback'
import { downloadPlanExport } from '~/services/plan-transfer'
import { fetchOlderWorkoutSets, fetchPlanReplacementContext } from '~/services/workouts'

const props = defineProps<{
  id: string
}>()
const profile = useProfile()
const client = usePlanClient()
const { user } = useAuthState()
const { session, local, deleted, loading, pageError, error, storageError, syncing, saving, deleting, update, sync, load, cancelStart, remove, changeDecision } = useWorkoutPage(props.id)
const pwa = usePwaState()
function loadOlderHistory(exerciseId: string, before: string) {
  return fetchOlderWorkoutSets(client, props.id, exerciseId, before)
}
const guides = shallowRef<Record<string, ExerciseGuideFields>>({})
const catalogIds = computed(() => [...new Set(session.value?.exercises.map(item => item.exerciseId) ?? [])].sort().join(','))
watch([catalogIds, () => pwa.value.offline, () => user.value?.id], async ([ids, offline, owner], _, onCleanup) => {
  if (!ids || offline || !owner) {
    guides.value = {}
    return
  }
  const run = new AbortController()
  onCleanup(() => run.abort())
  try {
    const current = await fetchExerciseGuideOverrides(client, ids.split(','), run.signal)
    if (!run.signal.aborted) guides.value = current
  }
  catch {
    if (!run.signal.aborted) guides.value = {}
  }
}, { immediate: true })
const invalid = ref<Record<string, boolean>>({})
const finishDialog = ref<'completed' | 'abandoned' | null>(null)
const discardDialog = ref(false)
const cancelDialog = ref(false)
const deleteDialog = ref(false)
const focusMode = ref(true)
const selectedSetId = ref<string | null>(null)
const replacementId = ref<string | null>(null)
const replacementBaseId = ref<string | null>(null)
const replacement = ref<CatalogExercise | null>(null)
const replacementError = ref('')
const replacementScope = ref<'session' | 'plan' | null>(null)
const replacementPlan = ref<PlanReplacementContext | null>(null)
const replacementPlanLoading = ref(false)
const replacementPlanError = ref('')
let replacementRequest = 0
const replacing = ref(false)
const nextSetNotice = ref('')
const replacementExercise = computed(() => session.value?.exercises.find(item => item.id === replacementId.value))
const immersive = computed(() => session.value?.status === 'active' && focusMode.value)
const editable = computed(() => session.value?.status === 'active' && Boolean(local.value) && !local.value?.conflict && !storageError.value && !loading.value && !deleting.value)
const decisionEditable = computed(() => session.value?.status !== 'abandoned' && !local.value?.conflict && !storageError.value && !loading.value && !deleting.value && invalidCount.value === 0)
const invalidCount = computed(() => Object.values(invalid.value).filter(Boolean).length)
const summary = computed(() => session.value ? workoutSummary(session.value) : null)
const canCompleteRest = computed(() => editable.value && saving.value === 0 && !finishDialog.value && !discardDialog.value && !deleteDialog.value && !replacementId.value)
useRestCompletion(computed(() => session.value?.restEndsAt ?? null), canCompleteRest, async (end) => {
  const saved = await update((value) => {
    if (value.restEndsAt !== end || Date.parse(end) > Date.now()) return false
    value.restEndsAt = null
  })
  if (saved) {
    nextSetNotice.value = 'Przerwa zakończona. Kolejna seria jest gotowa.'
    signalNextSet()
  }
  return saved
})
watch(() => session.value?.restEndsAt, (end) => {
  if (end) nextSetNotice.value = ''
})
function openReplacement(id: string) {
  replacementId.value = id
  replacementBaseId.value = session.value?.exercises.find(item => item.id === id)?.exerciseId ?? null
  replacement.value = null
  replacementError.value = ''
  replacementScope.value = null
  replacementPlan.value = null
  void loadReplacementPlan()
}
async function loadReplacementPlan() {
  const request = ++replacementRequest
  const owner = user.value?.id
  const exerciseId = replacementId.value
  replacementPlan.value = null
  replacementPlanError.value = ''
  replacementPlanLoading.value = false
  if (!exerciseId) return
  if (local.value?.start || local.value?.queue.length || syncing.value || saving.value) {
    replacementPlanError.value = 'Najpierw zsynchronizuj trening, aby zmienić również plan.'
    return
  }
  if (!navigator.onLine) {
    replacementPlanError.value = 'Zmiana planu wymaga odczytu jego aktualnej wersji. Połącz się z internetem lub zmień tylko ten trening.'
    return
  }
  replacementPlanLoading.value = true
  try {
    const context = await fetchPlanReplacementContext(client, props.id, exerciseId)
    if (request !== replacementRequest || user.value?.id !== owner) return
    replacementPlan.value = context
    if (!context) replacementPlanError.value = 'Nie można powiązać tej pozycji z aktualnym planem. Możesz zmienić tylko tę sesję; stałą zmianę wprowadź w edytorze planu.'
  }
  catch (cause) {
    if (request === replacementRequest) replacementPlanError.value = cause instanceof Error ? cause.message : 'Nie udało się sprawdzić planu.'
  }
  finally {
    if (request === replacementRequest) replacementPlanLoading.value = false
  }
}
onBeforeUnmount(() => {
  replacementRequest++
})
function closeReplacement() {
  if (replacing.value) return
  replacementRequest++
  replacementId.value = null
  replacement.value = null
  replacementScope.value = null
  replacementPlan.value = null
  replacementPlanLoading.value = false
}
async function confirmReplacement() {
  if (!replacement.value || !replacementId.value || !editable.value || replacing.value) return
  replacing.value = true
  replacementError.value = ''
  const chosen = replacement.value
  const exerciseId = replacementId.value
  const baseId = replacementBaseId.value
  const planContext = replacementScope.value === 'plan' ? replacementPlan.value : null
  if (!replacementScope.value || (replacementScope.value === 'plan' && !planContext)) {
    replacing.value = false
    return
  }
  let target: string | null = null
  let targetExerciseId = exerciseId
  const saved = await update((value) => {
    if (value.exercises.find(item => item.id === exerciseId)?.exerciseId !== baseId) throw new Error('Ćwiczenie zmieniło się podczas wyboru. Otwórz katalog ponownie.')
    const descriptor = exerciseSchema.parse({ name: chosen.name, equipment: chosen.equipment, muscleGroup: chosen.muscle_group, loadMode: chosen.load_mode, weightConvention: chosen.weight_convention, weightIncrementKg: chosen.weight_increment_kg })
    const result = replaceWorkoutExercise(value, exerciseId, {
      id: chosen.id, name: descriptor.name, equipment: descriptor.equipment, loadMode: descriptor.loadMode, weightConvention: descriptor.weightConvention,
    }, () => crypto.randomUUID())
    Object.assign(value, result.session)
    target = result.selectedSetId
    const targetExercise = result.session.exercises.find(item => item.sets.some(set => set.id === target))
    if (!targetExercise) throw new Error('Nie udało się wskazać zamiennika.')
    targetExerciseId = targetExercise.id
  }, planContext
    ? () => ({
        planId: planContext.planId, planRevision: planContext.planRevision, planExerciseId: planContext.planExerciseId,
        workoutExerciseId: exerciseId, expectedExerciseId: planContext.expectedExerciseId,
        replacementExerciseId: chosen.id, replacementWorkoutExerciseId: targetExerciseId,
      })
    : undefined)
  replacing.value = false
  if (saved) {
    selectedSetId.value = target
    closeReplacement()
  }
  else replacementError.value = error.value || 'Nie udało się zapisać podmiany lokalnie. Spróbuj ponownie.'
}
const pendingPlanChange = computed(() => local.value?.queue.some(operation => operation.payload.planReplacement))
const saveLabel = computed(() => {
  if (storageError.value) return 'Brak lokalnego zapisu'
  if (saving.value) return 'Zapisywanie lokalnie…'
  if (local.value?.conflict) return 'Konflikt · szkic zachowany lokalnie'
  if (local.value?.start) return 'Oczekuje na rozpoczęcie na koncie'
  if (!session.value) return 'Brak odczytanego treningu'
  if (local.value?.queue.length) {
    if (pendingPlanChange.value) return syncing.value ? 'Trening i plan zapisane lokalnie · synchronizacja…' : 'Zmiana treningu i planu czeka na synchronizację'
    return syncing.value ? 'Zapisano lokalnie · synchronizacja…' : 'Zapisano lokalnie · oczekuje na synchronizację'
  }
  return 'Zapisano na koncie'
})
function change(exerciseId: string, next: WorkoutSet) {
  void update((value) => {
    const exercise = value.exercises.find(item => item.id === exerciseId)
    const index = exercise?.sets.findIndex(set => set.id === next.id) ?? -1
    if (!exercise || index < 0)
      return
    const wasCompleted = exercise.sets[index]?.status === 'completed'
    exercise.sets[index] = next
    if (next.status === 'completed' && !wasCompleted)
      value.restEndsAt = exercise.restSeconds && value.exercises.some(item => item.sets.some(set => set.status === 'pending')) ? new Date(Date.now() + exercise.restSeconds * 1000).toISOString() : null
  })
}
function addSet(exerciseId: string) {
  void update((value) => {
    const exercise = value.exercises.find(item => item.id === exerciseId)
    if (!exercise || exercise.sets.length >= 40)
      return
    exercise.sets.push({ id: crypto.randomUUID(), setType: 'working', plannedRepsMin: null, plannedRepsMax: null, plannedWeightKg: null, reps: null, weightKg: null, status: 'pending', completedAt: null })
  })
}
async function finish() {
  if (!finishDialog.value)
    return
  const status = finishDialog.value
  if (await update(value => Object.assign(value, finishWorkout(value, status))))
    finishDialog.value = null
}
async function discard() {
  await load(true)
  discardDialog.value = false
}
function exportDraft() {
  if (local.value)
    downloadPlanExport(JSON.stringify({ format: 'silka-workout-recovery', schemaVersion: 1, session: local.value.session }, null, 2), 'silka-workout-recovery.json')
}
function previous(exerciseId: string, position: number, setType: string) {
  return local.value?.previous.find(item => item.workoutExerciseId === exerciseId)?.sets.find(set => set.position === position && set.setType === setType)
}
function timer(extend: boolean) {
  void update((value) => {
    value.restEndsAt = extend ? new Date(Math.max(Date.now(), Date.parse(value.restEndsAt ?? '') || 0) + 30000).toISOString() : null
  })
}
async function cancel() {
  await cancelStart()
  cancelDialog.value = false
  await navigateTo('/')
}
async function confirmDelete() {
  if (!session.value || !await remove(props.id, session.value.revision))
    return
  deleteDialog.value = false
  clearNuxtData(key => key.startsWith('progress-') || key.startsWith('workout-dashboard:'))
  await navigateTo('/progress')
}
const sessionDate = computed(() => session.value ? new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeStyle: 'short', timeZone: profile.data.value?.timezone ?? 'Europe/Warsaw' }).format(new Date(session.value.startedAt)) : '')
useHead({ title: () => `${session.value?.workoutName ?? 'Trening'} — Siłka` })
</script>

<template>
  <NuxtLayout :name="immersive ? 'workout' : 'default'">
    <div>
      <p
        class="sr-only"
        role="status"
        aria-live="polite"
      >
        {{ nextSetNotice }}
      </p>
      <NuxtLink
        to="/"
        class="mb-4 inline-flex min-h-11 items-center text-sm text-secondary"
      >← Start</NuxtLink>
      <UiPageHeading
        v-if="!immersive"
        :eyebrow="session?.planName ?? 'Twoja sesja'"
        :title="session?.workoutName ?? 'Trening'"
      />
      <p
        v-if="loading"
        role="status"
        class="mb-5 text-secondary"
      >
        Otwieranie treningu…
      </p>
      <div
        v-if="!deleted"
        class="mb-6 space-y-3 border-b border-white/15 pb-5"
      >
        <p
          role="status"
          class="min-h-10 text-sm"
          :class="local?.queue.length || local?.conflict ? 'text-accent' : 'text-secondary'"
        >
          {{ saveLabel }}
        </p>
        <p
          v-if="storageError || error || pageError"
          role="alert"
          class="text-sm text-red-300"
        >
          {{ storageError || error || pageError }}
        </p>
        <div class="flex flex-wrap gap-2">
          <UiBaseButton
            v-if="(local?.queue.length || local?.start) && error"
            variant="secondary"
            :busy="syncing"
            :disabled="Boolean(local?.conflict)"
            @click="sync"
          >
            Ponów synchronizację
          </UiBaseButton>
          <UiBaseButton
            v-if="!session && !local?.start"
            variant="secondary"
            :busy="loading"
            @click="load()"
          >
            Spróbuj ponownie
          </UiBaseButton>
          <UiBaseButton
            v-if="local?.conflict"
            variant="secondary"
            @click="exportDraft"
          >
            Pobierz szkic wyników
          </UiBaseButton>
          <UiBaseButton
            v-if="local?.conflict && session"
            variant="secondary"
            :disabled="syncing"
            @click="discardDialog = true"
          >
            Odczytaj wersję z konta
          </UiBaseButton>
        </div>
      </div>
      <p
        v-if="deleted"
        role="status"
        class="mb-5 text-secondary"
      >
        Ten trening został trwale usunięty.
        <NuxtLink
          to="/progress"
          class="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
        >Wróć do historii</NuxtLink>
      </p>
      <UiBaseButton
        v-if="local?.conflict && local.start"
        variant="secondary"
        :disabled="syncing"
        class="mb-5"
        @click="cancelDialog = true"
      >
        Anuluj próbę rozpoczęcia
      </UiBaseButton>
      <template v-if="session">
        <div
          v-if="!immersive"
          class="mb-5 flex flex-wrap items-center justify-between gap-3"
        >
          <p class="text-sm text-secondary">
            {{ sessionDate }}
          </p><UiBaseButton
            variant="secondary"
            :disabled="loading || saving > 0 || deleting"
            @click="deleteDialog = true"
          >
            Usuń ten trening
          </UiBaseButton>
        </div>
        <WorkoutRestTimer
          v-if="session.status === 'active' && !immersive"
          :ends-at="session.restEndsAt"
          :disabled="!editable || saving > 0"
          @stop="timer(false)"
          @extend="timer(true)"
        />
        <WorkoutFocus
          v-if="immersive"
          v-model:selected-id="selectedSetId"
          :session="session"
          :previous="local?.previous ?? []"
          :timezone="profile.data.value?.timezone"
          :load-older-history="loadOlderHistory"
          :guides="guides"
          :editable="editable"
          :decision-editable="decisionEditable"
          :busy="saving > 0 || invalidCount > 0"
          @change="change"
          @decision="changeDecision"
          @validity="(id, value) => invalid[id] = value"
          @stop="timer(false)"
          @extend="timer(true)"
          @finish="finishDialog = 'completed'"
          @list="focusMode = false"
          @replace="openReplacement"
        />
        <UiBaseButton
          v-if="session.status === 'active' && !immersive"
          variant="secondary"
          class="mb-5"
          :disabled="saving > 0 || invalidCount > 0"
          @click="focusMode = true"
        >
          Wróć do bieżącej serii
        </UiBaseButton>
        <section
          v-if="session.status !== 'active'"
          class="panel mb-5 p-6"
        >
          <p class="eyebrow">
            {{ session.status === 'completed' ? 'Trening zakończony' : 'Trening porzucony' }}
          </p><h2 class="mt-3 text-2xl font-semibold">
            {{ summary?.completed }} wykonanych serii
          </h2><p class="mt-2 text-sm text-secondary">
            {{ summary?.minutes }} min · {{ summary?.skipped }} pominiętych serii
          </p>
          <p
            v-if="local?.queue.length"
            class="mt-4 text-sm text-accent"
          >
            Zmiany w tej sesji są zapisane lokalnie i czekają na synchronizację.
          </p>
        </section>
        <div
          v-if="!immersive"
          class="space-y-9"
        >
          <section
            v-for="(exercise, ei) in session.exercises"
            :key="exercise.id"
            class="ledger-section space-y-4"
          >
            <div class="flex items-start gap-4">
              <span
                class="ledger-number text-5xl text-secondary"
                aria-hidden="true"
              >{{ String(ei + 1).padStart(2, '0') }}</span>
              <div class="min-w-0">
                <p class="eyebrow">
                  Ćwiczenie {{ ei + 1 }} z {{ session.exercises.length }}
                </p><h2 class="mt-2 text-2xl font-bold tracking-tight">
                  {{ exercise.name }}
                </h2><p class="mt-2 text-sm text-secondary">
                  {{ exercise.equipment }} · {{ ({ total: 'kg łącznie', per_hand: 'kg na rękę', bodyweight: 'masa ciała + dodatkowe kg', assistance: 'kg asysty' })[exercise.weightConvention] }}
                </p>
              </div>
            </div>
            <ExercisesGuide
              :name="exercise.name"
              :exercise-id="exercise.exerciseId"
              :override="guides[exercise.exerciseId]"
            />
            <WorkoutPreviousDecision
              v-if="session.status === 'active'"
              :previous="local?.previous.find(item => item.workoutExerciseId === exercise.id)"
            />
            <UiBaseButton
              v-if="editable && exercise.sets.some(set => set.status === 'pending')"
              variant="secondary"
              :disabled="saving > 0 || invalidCount > 0"
              @click="openReplacement(exercise.id)"
            >
              Zamienniki ćwiczenia
            </UiBaseButton>
            <p
              v-if="exercise.notes"
              class="text-sm whitespace-pre-wrap text-secondary"
            >
              {{ exercise.notes }}
            </p>
            <LazyWorkoutSuggestion
              v-if="editable"
              :key="exercise.exerciseId"
              :exercise="exercise"
              :started-at="session.startedAt"
              :session-id="session.id"
              :disabled="saving > 0 || invalidCount > 0"
            />
            <p
              v-if="!local?.previous.some(item => item.workoutExerciseId === exercise.id) && session.status === 'active'"
              class="text-xs text-secondary"
            >
              Poprzedni wynik niedostępny.
            </p>
            <WorkoutSetRow
              v-for="(set, si) in exercise.sets"
              :key="set.id"
              :set="set"
              :index="si"
              :convention="exercise.weightConvention"
              :bodyweight="exercise.loadMode === 'bodyweight'"
              :disabled="!editable"
              :busy="saving > 0"
              :previous="previous(exercise.id, si, set.setType)"
              @change="change(exercise.id, $event)"
              @validity="invalid[set.id] = $event"
            />
            <UiBaseButton
              v-if="editable"
              variant="secondary"
              class="w-full"
              :disabled="saving > 0 || exercise.sets.length >= 40 || invalidCount > 0"
              @click="addSet(exercise.id)"
            >
              + Dodaj serię
            </UiBaseButton>
            <WorkoutLoadDecision
              :name="exercise.name"
              :value="exercise.nextLoadDecision"
              :disabled="!decisionEditable"
              :bodyweight="exercise.loadMode === 'bodyweight'"
              :assisted="exercise.loadMode === 'assisted'"
              @change="changeDecision(exercise.id, $event)"
            />
          </section>
        </div>
        <div
          v-if="session.status === 'active' && !immersive"
          class="mt-8 flex flex-wrap gap-3 border-t border-white/15 bg-background pt-5"
        >
          <UiBaseButton
            class="grow"
            :disabled="!editable || saving > 0 || invalidCount > 0"
            @click="finishDialog = 'completed'"
          >
            Zakończ trening
          </UiBaseButton><UiBaseButton
            variant="secondary"
            :disabled="!editable || saving > 0 || invalidCount > 0"
            @click="finishDialog = 'abandoned'"
          >
            Porzuć
          </UiBaseButton>
        </div>
      </template>
      <UiDialog
        v-if="replacementId && !replacementScope"
        title="Gdzie podmienić ćwiczenie?"
        @close="closeReplacement"
      >
        <p class="text-sm text-secondary">
          {{ replacementExercise?.name }}
        </p>
        <div class="mt-5 space-y-3">
          <UiBaseButton
            variant="secondary"
            class="w-full flex-col items-start gap-2 whitespace-normal py-4 text-left hover:border-accent hover:bg-interactive active:bg-interactive"
            @click="replacementScope = 'session'"
          >
            <span class="font-semibold">Tylko ten trening</span><span class="text-sm font-normal text-secondary">Jednorazowy zamiennik. Następna sesja będzie zgodna z planem.</span>
          </UiBaseButton>
          <UiBaseButton
            variant="secondary"
            class="w-full flex-col items-start gap-2 whitespace-normal py-4 text-left hover:border-accent hover:bg-interactive active:bg-interactive"
            :disabled="!replacementPlan || replacementPlanLoading || Boolean(local?.queue.length) || syncing || saving > 0"
            @click="replacementScope = 'plan'"
          >
            <span class="font-semibold">Ten trening i mój plan</span><span class="text-sm font-normal text-secondary">Zamiennik zostanie w tej pozycji planu na przyszłe treningi. Zmiana dotyczy wyłącznie Twojego konta.</span>
          </UiBaseButton>
        </div>
        <p
          v-if="replacementPlanLoading"
          role="status"
          class="mt-4 text-sm text-secondary"
        >
          Sprawdzanie Twojego planu…
        </p>
        <p
          v-if="replacementPlan"
          class="mt-4 text-sm text-secondary"
        >
          Pozycja w planie: {{ replacementPlan.planExerciseName }} · {{ replacementPlan.workoutName }} · {{ replacementPlan.planName }}.
        </p>
        <div
          v-if="replacementPlanError"
          class="mt-4 space-y-3"
        >
          <p
            role="status"
            class="text-sm text-secondary"
          >
            {{ replacementPlanError }}
          </p><UiBaseButton
            variant="secondary"
            :busy="replacementPlanLoading"
            @click="loadReplacementPlan"
          >
            Sprawdź ponownie
          </UiBaseButton>
        </div>
      </UiDialog>
      <UiDialog
        v-if="replacementId && replacementScope && !replacement"
        title="Podmień ćwiczenie"
        @close="closeReplacement"
      >
        <p class="mb-4 text-sm text-secondary">
          Wybierz zamiennik dla: {{ replacementExercise?.name }}.
        </p>
        <LazyPlansExercisePicker
          :replacing="replacementExercise ? { id: replacementExercise.exerciseId, name: replacementExercise.name, equipment: replacementExercise.equipment } : undefined"
          @select="replacement = $event"
          @close="closeReplacement"
        />
      </UiDialog>
      <UiDialog
        v-if="replacementId && replacementScope && replacement"
        title="Potwierdź podmianę"
        :busy="replacing"
        @close="closeReplacement"
      >
        <p class="text-sm text-secondary">
          Zamiast: {{ replacementExercise?.name }}
        </p>
        <p class="mt-2 text-xl font-semibold">
          {{ replacement.name }}
        </p>
        <p class="mt-4 text-sm leading-relaxed text-secondary">
          {{ replacementScope === 'plan' ? 'Zmienisz ćwiczenie w tej sesji i w tej pozycji swojego planu. Zmiana nie dotyczy kont innych osób.' : 'Zmienisz ćwiczenie tylko w tym treningu.' }} Pozostaną zakresy powtórzeń i czas przerwy. Wpisz ciężar dla nowego ćwiczenia; poprzednie obciążenia i wskazówki nie będą przenoszone.
        </p>
        <p
          v-if="replacementScope === 'plan' && replacementPlan"
          class="mt-3 text-sm text-secondary"
        >
          W Twoim planie: {{ replacementPlan.planExerciseName }} · {{ replacementPlan.workoutName }} · {{ replacementPlan.planName }}. Zapis sesji i planu nastąpi razem po udanej synchronizacji. Poprzednie treningi zachowają swoje wyniki.
        </p>
        <p
          v-if="replacementExercise?.sets.some(set => set.status !== 'pending')"
          class="mt-3 text-sm leading-relaxed text-secondary"
        >
          Dotychczasowe wyniki pozostaną przy starym ćwiczeniu. Jego oczekujące serie oznaczymy jako pominięte, a zamiennik z pozostałymi seriami dopiszemy na końcu sesji i od razu go otworzymy.
        </p>
        <p
          v-if="replacementError"
          role="alert"
          class="mt-4 text-sm text-red-300"
        >
          {{ replacementError }}
        </p>
        <div class="mt-5 flex flex-wrap gap-3">
          <UiBaseButton
            :busy="replacing"
            :disabled="!editable || saving > 0 || replacement.id === replacementExercise?.exerciseId"
            @click="confirmReplacement"
          >
            {{ replacementScope === 'plan' ? 'Podmień w treningu i moim planie' : 'Podmień ćwiczenie' }}
          </UiBaseButton>
          <UiBaseButton
            variant="secondary"
            :disabled="replacing"
            @click="replacementScope = null"
          >
            Zmień zakres
          </UiBaseButton>
          <UiBaseButton
            variant="secondary"
            :disabled="replacing"
            @click="closeReplacement"
          >
            Anuluj
          </UiBaseButton>
        </div>
      </UiDialog>
      <UiDialog
        v-if="deleteDialog && session"
        title="Trwale usunąć trening?"
        :busy="deleting"
        @close="deleteDialog = false"
      >
        <p class="font-semibold">
          {{ session.workoutName }}
        </p><p class="mt-1 text-sm text-secondary">
          {{ sessionDate }} · {{ summary?.completed }} wykonanych serii
        </p><p class="mt-5 leading-relaxed text-secondary">
          Usuniesz tę sesję i wszystkie jej serie z historii. Przestanie być uwzględniana w statystykach, rekordach i kolejnych sugestiach ciężaru. Planu treningowego to nie zmieni. Tej operacji nie można cofnąć.
        </p><p
          v-if="local?.queue.length || local?.conflict"
          class="mt-3 text-sm text-accent"
        >
          Usunięcie odrzuci również lokalny szkic i niewysłane zmiany tego treningu.
        </p><p
          v-if="error"
          role="alert"
          class="mt-4 text-sm text-red-300"
        >
          {{ error }}
        </p><div class="mt-6 flex flex-wrap gap-3">
          <UiBaseButton
            variant="secondary"
            :disabled="deleting"
            @click="deleteDialog = false"
          >
            Anuluj
          </UiBaseButton><UiBaseButton
            variant="secondary"
            class="border-red-300/50 text-red-300"
            :busy="deleting"
            @click="confirmDelete"
          >
            {{ deleting ? 'Usuwanie…' : 'Usuń trwale' }}
          </UiBaseButton>
        </div>
      </UiDialog>
      <UiDialog
        v-if="finishDialog"
        :title="finishDialog === 'completed' ? 'Zakończyć trening?' : 'Porzucić trening?'"
        :busy="saving > 0"
        @close="finishDialog = null"
      >
        <p class="mb-5 leading-relaxed text-secondary">
          {{ finishDialog === 'completed' ? 'Pozostałe serie zostaną oznaczone jako pominięte. Wyniki trafią do podsumowania; po zakończeniu nie można ich edytować.' : 'Wyniki pozostaną w porzuconej sesji, ale nie będą uwzględniane w postępach.' }} Zapis na koncie nastąpi po wysłaniu wcześniejszych zmian.
        </p><UiBaseButton
          :busy="saving > 0"
          @click="finish"
        >
          {{ finishDialog === 'completed' ? 'Zakończ i podsumuj' : 'Potwierdź porzucenie' }}
        </UiBaseButton>
        <p
          v-if="error"
          role="alert"
          class="mt-4 text-red-300"
        >
          {{ error }}
        </p>
      </UiDialog>
      <UiDialog
        v-if="cancelDialog"
        title="Anulować próbę rozpoczęcia?"
        @close="cancelDialog = false"
      >
        <p class="mb-5 text-secondary">
          Plan lub ćwiczenia są niedostępne, plan zmienił się albo na koncie trwa już inny trening. Ta próba nie utworzyła sesji. Wróć na Start i odczytaj aktualne dane.
        </p><UiBaseButton @click="cancel">
          Anuluj próbę i wróć na Start
        </UiBaseButton>
      </UiDialog>
      <UiDialog
        v-if="discardDialog"
        title="Odrzucić lokalne zmiany?"
        :busy="loading"
        @close="discardDialog = false"
      >
        <p class="mb-5 text-secondary">
          Najpierw możesz pobrać szkic wyników. Odczyt wersji z konta zastąpi lokalny szkic i kolejkę zmian; nie połączy ich automatycznie.
        </p><UiBaseButton
          :busy="loading"
          @click="discard"
        >
          Odrzuć szkic i odczytaj konto
        </UiBaseButton>
      </UiDialog>
    </div>
  </NuxtLayout>
</template>
