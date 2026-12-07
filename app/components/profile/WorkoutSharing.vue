<script setup lang="ts">
import { fetchWorkoutSharing, saveWorkoutSharing } from '~/services/admin-users'

const { user } = useAuthState()
const { $supabase } = useNuxtApp()
const enabled = ref<boolean | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const retry = ref(0)

watch([() => user.value?.id, retry], async ([id], _, onCleanup) => {
  enabled.value = null
  saving.value = false
  error.value = ''
  notice.value = ''
  if (!id || !$supabase) return
  const run = new AbortController()
  onCleanup(() => run.abort())
  loading.value = true
  try {
    const current = await fetchWorkoutSharing($supabase, id, run.signal)
    if (!run.signal.aborted) enabled.value = current
  }
  catch {
    if (!run.signal.aborted) error.value = 'Nie udało się sprawdzić ustawienia.'
  }
  finally {
    if (!run.signal.aborted) loading.value = false
  }
}, { immediate: true })

async function change(next: boolean) {
  const id = user.value?.id
  if (!id || !$supabase || enabled.value === null || saving.value) return
  saving.value = true
  notice.value = ''
  error.value = ''
  try {
    const current = await saveWorkoutSharing($supabase, id, next)
    if (user.value?.id !== id) return
    enabled.value = current
    notice.value = next ? 'Treningi są teraz udostępnione.' : 'Udostępnianie zostało wyłączone.'
  }
  catch {
    if (user.value?.id !== id) return
    enabled.value = null
    error.value = 'Nie udało się potwierdzić zapisu. Sprawdź ustawienie ponownie.'
  }
  finally {
    if (user.value?.id === id) saving.value = false
  }
}
</script>

<template>
  <section
    class="my-7 max-w-2xl border-t border-white/15 pt-5"
    aria-labelledby="share-workouts-title"
  >
    <h2
      id="share-workouts-title"
      class="text-xl font-semibold"
    >
      Udostępnianie treningów
    </h2>
    <p class="mt-2 text-sm leading-relaxed text-secondary">
      Możesz udostępnić administratorom Siłki swoje ukończone treningi, ćwiczenia i wyniki serii. Plany, prywatne notatki i rozpoczęte treningi nie są udostępniane. Dostęp możesz wyłączyć w każdej chwili.
    </p>
    <p
      v-if="loading"
      class="mt-3 text-sm text-secondary"
      role="status"
    >
      Sprawdzanie ustawienia…
    </p>
    <div
      v-else-if="error"
      class="mt-3 flex flex-wrap items-center gap-3 text-sm text-red-300"
      role="alert"
    >
      <p>{{ error }}</p>
      <UiBaseButton
        variant="secondary"
        @click="retry++"
      >
        Sprawdź ponownie
      </UiBaseButton>
    </div>
    <div
      v-else-if="enabled !== null"
      class="mt-3 flex flex-wrap items-center gap-3"
    >
      <UiBaseButton
        variant="secondary"
        :busy="saving"
        @click="change(!enabled)"
      >
        {{ enabled ? 'Wyłącz udostępnianie' : 'Udostępnij treningi administratorom' }}
      </UiBaseButton>
      <p
        class="text-sm text-secondary"
        role="status"
      >
        {{ notice || (enabled ? 'Udostępnianie włączone' : 'Udostępnianie wyłączone') }}
      </p>
    </div>
  </section>
</template>
