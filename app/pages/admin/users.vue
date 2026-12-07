<script setup lang="ts">
import { fetchAdminRoster, fetchSharedWorkouts, fetchSharedWorkout } from '~/services/admin-users'
import type { AdminUser, AdminWorkoutRow, AdminWorkoutDetail } from '~/services/admin-users'

useHead({ title: 'Użytkownicy — Admin — Siłka' })
const client = usePlanClient()
const users = shallowRef<AdminUser[]>([])
const workouts = shallowRef<AdminWorkoutRow[]>([])
const target = shallowRef<AdminUser | null>(null)
const chosen = shallowRef<AdminWorkoutRow | null>(null)
const detail = shallowRef<AdminWorkoutDetail | null>(null)
const loading = ref(false)
const error = ref('')
const page = ref(0)
const more = ref(false)
const date = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })
const weight = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 })
const units = { total: 'kg', per_hand: 'kg na rękę', assistance: 'kg asysty', bodyweight: 'kg dodatkowo' }
let request: AbortController | null = null

function started(value: string) {
  return date.format(new Date(value))
}

async function load(nextPage = 0) {
  request?.abort()
  const run = new AbortController()
  request = run
  const account = target.value
  const picked = chosen.value
  loading.value = true
  error.value = ''
  // Don't keep previously viewed workout results when checking access again.
  detail.value = null
  if (!picked && account) workouts.value = []
  try {
    if (account && picked) {
      const current = await fetchSharedWorkout(client, account.id, picked.id, run.signal)
      if (!run.signal.aborted) detail.value = current
    }
    else if (account) {
      const current = await fetchSharedWorkouts(client, account.id, nextPage, run.signal)
      if (!run.signal.aborted) {
        workouts.value = current.rows
        more.value = current.more
      }
    }
    else {
      const current = await fetchAdminRoster(client, nextPage, run.signal)
      if (!run.signal.aborted) {
        users.value = current.rows
        more.value = current.more
      }
    }
  }
  catch (cause) {
    if (!run.signal.aborted) error.value = cause instanceof Error ? cause.message : 'Nie udało się pobrać danych.'
  }
  finally {
    if (!run.signal.aborted) {
      page.value = nextPage
      loading.value = false
    }
  }
}

function openUser(user: AdminUser) {
  if (!user.can_view) return
  target.value = user
  chosen.value = null
  void load()
}

function openWorkout(workout: AdminWorkoutRow) {
  chosen.value = workout
  void load()
}

function back() {
  if (chosen.value) chosen.value = null
  else target.value = null
  void load()
}

onMounted(() => {
  void load()
})
onBeforeUnmount(() => request?.abort())
</script>

<template>
  <div class="max-w-3xl">
    <button
      v-if="target"
      type="button"
      class="mb-5 inline-flex min-h-11 items-center text-sm text-secondary"
      @click="back"
    >
      {{ chosen ? '← Treningi użytkownika' : '← Użytkownicy' }}
    </button>
    <NuxtLink
      v-else
      to="/admin"
      class="mb-5 inline-flex min-h-11 items-center text-sm text-secondary"
    >← Panel admina</NuxtLink>
    <UiPageHeading
      eyebrow="Admin · tylko podgląd"
      :title="chosen?.name ?? target?.display_name ?? 'Użytkownicy'"
      :description="chosen ? started(chosen.started_at) : target ? 'Ukończone treningi' : 'Treningi są widoczne tylko wtedy, gdy użytkownik je udostępni.'"
    />
    <p
      v-if="loading"
      class="text-secondary"
      role="status"
    >
      Wczytywanie…
    </p>
    <div
      v-else-if="error"
      class="flex flex-wrap items-center gap-3 text-red-300"
      role="alert"
    >
      <p>{{ error }}</p>
      <UiBaseButton
        variant="secondary"
        @click="load(page)"
      >
        Spróbuj ponownie
      </UiBaseButton>
    </div>
    <template v-else-if="!target">
      <ul class="divide-y divide-white/10 border-y border-white/10">
        <li
          v-for="user in users"
          :key="user.id"
          class="flex flex-wrap items-center justify-between gap-3 py-4"
        >
          <div class="min-w-0 break-words">
            <p class="font-semibold">
              {{ user.display_name }} <span
                v-if="user.is_self"
                class="text-sm font-normal text-secondary"
              >(Twoje konto)</span>
            </p>
            <p
              v-if="!user.can_view"
              class="text-sm text-secondary"
            >
              Treningi nieudostępnione
            </p>
          </div>
          <UiBaseButton
            v-if="user.can_view"
            variant="secondary"
            :aria-label="`Treningi: ${user.display_name}`"
            @click="openUser(user)"
          >
            Treningi
          </UiBaseButton>
        </li>
      </ul>
      <p
        v-if="!users.length"
        class="py-4 text-secondary"
      >
        Brak kont do pokazania.
      </p>
    </template>
    <template v-else-if="!chosen">
      <ul
        v-if="workouts.length"
        class="divide-y divide-white/10 border-y border-white/10"
      >
        <li
          v-for="workout in workouts"
          :key="workout.id"
          class="flex flex-wrap items-center justify-between gap-3 py-4"
        >
          <div class="min-w-0 break-words">
            <p class="font-semibold">
              {{ workout.name }}
            </p>
            <p class="text-sm text-secondary">
              {{ started(workout.started_at) }}
            </p>
          </div>
          <UiBaseButton
            variant="secondary"
            :aria-label="`Podgląd: ${workout.name}, ${started(workout.started_at)}`"
            @click="openWorkout(workout)"
          >
            Podgląd
          </UiBaseButton>
        </li>
      </ul>
      <p
        v-else
        class="text-secondary"
      >
        Brak ukończonych treningów do pokazania.
      </p>
    </template>
    <template v-else-if="detail">
      <ul class="space-y-4">
        <li
          v-for="exercise in detail.exercises"
          :key="exercise.id"
          class="panel p-4"
        >
          <h2 class="break-words font-semibold">
            {{ exercise.name }}
          </h2>
          <ul
            v-if="exercise.sets.length"
            class="mt-2 space-y-1 text-sm text-secondary"
          >
            <li
              v-for="(set, n) in exercise.sets"
              :key="set.id"
            >
              {{ set.set_type === 'warmup' ? 'Rozgrzewka' : `Seria ${n + 1}` }}:
              {{ set.reps }} powt.{{ set.weight_kg === null ? '' : ` × ${weight.format(set.weight_kg)} ${units[exercise.weight_convention]}` }}
            </li>
          </ul>
          <p
            v-else
            class="mt-2 text-sm text-secondary"
          >
            Brak zapisanych serii.
          </p>
        </li>
      </ul>
      <p
        v-if="!detail.exercises.length"
        class="text-secondary"
      >
        Brak ćwiczeń do pokazania.
      </p>
    </template>
    <div
      v-if="!chosen && !loading && !error && (page > 0 || more)"
      class="mt-5 flex flex-wrap gap-2"
    >
      <UiBaseButton
        v-if="page > 0"
        variant="secondary"
        @click="load(page - 1)"
      >
        Poprzednia strona
      </UiBaseButton>
      <UiBaseButton
        v-if="more"
        variant="secondary"
        @click="load(page + 1)"
      >
        Następna strona
      </UiBaseButton>
    </div>
  </div>
</template>
