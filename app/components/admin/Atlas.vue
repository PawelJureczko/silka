<script setup lang="ts">
import type { ExerciseInput } from '#shared/schemas/plans'
import type { ExerciseGuideFields } from '#shared/schemas/exercise-guide'
import { filterCatalog } from '~/domain/catalog'
import { fetchAtlas, saveAtlasExercise, setAtlasArchived } from '~/services/admin-atlas'
import type { AtlasExercise } from '~/services/admin-atlas'

const client = usePlanClient()
const items = shallowRef<AtlasExercise[]>([])
const search = ref('')
const tab = ref<'active' | 'archived'>('active')
const loading = ref(false)
const busy = ref(false)
const loadError = ref('')
const changeError = ref('')
const notice = ref('')
const formOpen = ref(false)
const editing = ref<AtlasExercise | null>(null)
const archiveTarget = ref<AtlasExercise | null>(null)
const activeCount = computed(() => items.value.filter(item => !item.archived_at).length)
const archivedCount = computed(() => items.value.length - activeCount.value)
const filtered = computed(() => filterCatalog(items.value.filter(item => Boolean(item.archived_at) === (tab.value === 'archived')), search.value))
const panelTop = useTemplateRef<HTMLElement>('panelTop')
let opener: HTMLElement | null = null
let loader: AbortController | null = null
let attempt: { id: string, payload: string } | null = null
const msg = (cause: unknown) => cause instanceof Error ? cause.message : 'Nie udało się wykonać tej operacji.'

async function load() {
  loader?.abort()
  const run = new AbortController()
  loader = run
  loading.value = true
  loadError.value = ''
  try {
    const rows = await fetchAtlas(client, run.signal)
    if (!run.signal.aborted) items.value = rows
  }
  catch {
    if (!run.signal.aborted) loadError.value = 'Nie udało się pobrać atlasu. Spróbuj ponownie.'
  }
  finally {
    if (!run.signal.aborted) {
      loading.value = false
    }
  }
}
onMounted(() => {
  void load()
})
onBeforeUnmount(() => loader?.abort())

function openForm(record: AtlasExercise | null, event: MouseEvent) {
  if (busy.value) return
  opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  editing.value = record
  changeError.value = ''
  notice.value = ''
  attempt = null
  formOpen.value = true
}

function openArchive(record: AtlasExercise, event: MouseEvent) {
  if (busy.value) return
  opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  changeError.value = ''
  notice.value = ''
  archiveTarget.value = record
}

async function closeDialog() {
  if (busy.value) return
  formOpen.value = false
  archiveTarget.value = null
  await nextTick()
  if (opener?.isConnected) opener.focus()
  else panelTop.value?.focus()
}

function updateList(record: AtlasExercise) {
  items.value = [...items.value.filter(item => item.id !== record.id), record]
}

async function save(input: ExerciseInput, hints: ExerciseGuideFields) {
  if (busy.value) return
  busy.value = true
  changeError.value = ''
  const payload = JSON.stringify([input, hints])
  if (attempt?.payload !== payload) attempt = { id: crypto.randomUUID(), payload }
  try {
    const updated = await saveAtlasExercise(client, input, hints, editing.value, attempt.id)
    updateList(updated)
    notice.value = editing.value ? 'Zapisano zmiany.' : 'Dodano ćwiczenie do atlasu.'
    if (!editing.value) {
      tab.value = 'active'
      search.value = ''
    }
  }
  catch (cause) { changeError.value = msg(cause) }
  finally { busy.value = false }
  if (!changeError.value) await closeDialog()
}

async function archive() {
  const target = archiveTarget.value
  if (!target || busy.value) return
  busy.value = true
  changeError.value = ''
  try {
    const updated = await setAtlasArchived(client, target, !target.archived_at)
    updateList(updated)
    notice.value = updated.archived_at ? 'Ćwiczenie przeniesione do archiwum.' : 'Ćwiczenie wróciło do aktywnego atlasu.'
  }
  catch (cause) { changeError.value = msg(cause) }
  finally { busy.value = false }
  if (!changeError.value) await closeDialog()
}
</script>

<template>
  <section class="max-w-3xl">
    <div
      ref="panelTop"
      class="mb-5 flex flex-wrap items-center justify-between gap-3"
      tabindex="-1"
    >
      <div>
        <h2 class="text-xl font-semibold">
          Atlas ćwiczeń
        </h2>
        <p class="mt-1 text-sm text-secondary">
          Wspólny katalog Siłki
        </p>
      </div>
      <UiBaseButton
        :disabled="loading || !!loadError"
        @click="openForm(null, $event)"
      >
        + Dodaj ćwiczenie
      </UiBaseButton>
    </div>
    <div class="mb-4 flex flex-wrap gap-2">
      <UiBaseButton
        :variant="tab === 'active' ? 'primary' : 'secondary'"
        :aria-pressed="tab === 'active'"
        @click="tab = 'active'"
      >
        Aktywne ({{ activeCount }})
      </UiBaseButton>
      <UiBaseButton
        :variant="tab === 'archived' ? 'primary' : 'secondary'"
        :aria-pressed="tab === 'archived'"
        @click="tab = 'archived'"
      >
        Archiwum ({{ archivedCount }})
      </UiBaseButton>
    </div>
    <label class="mb-4 block text-sm">Szukaj w atlasie<input
      v-model="search"
      type="search"
      class="field mt-2"
      placeholder="Nazwa, sprzęt lub partia"
    /></label>
    <p
      v-if="notice"
      role="status"
      class="mb-4 text-sm text-accent"
    >
      {{ notice }}
    </p>
    <p
      v-if="loading"
      role="status"
      class="text-sm text-secondary"
    >
      Ładowanie ćwiczeń…
    </p>
    <div
      v-else-if="loadError"
      role="alert"
      class="flex flex-wrap items-center gap-3 text-sm text-red-300"
    >
      <p>{{ loadError }}</p>
      <UiBaseButton
        variant="secondary"
        @click="load"
      >
        Spróbuj ponownie
      </UiBaseButton>
    </div>
    <p
      v-else-if="!filtered.length"
      class="text-sm text-secondary"
    >
      {{ search.trim() ? 'Brak pasujących ćwiczeń.' : 'Nie ma tu jeszcze ćwiczeń.' }}
    </p>
    <ul
      v-else
      class="divide-y divide-white/10 border-y border-white/10"
    >
      <li
        v-for="item in filtered"
        :key="item.id"
        class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4"
      >
        <div class="min-w-0 flex-1 basis-36 break-words">
          <h3 class="font-semibold">
            {{ item.name }}
          </h3>
          <p class="mt-1 text-sm text-secondary">
            {{ item.equipment }} · {{ item.muscle_group }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <UiBaseButton
            variant="secondary"
            :aria-label="`Edytuj: ${item.name}`"
            @click="openForm(item, $event)"
          >
            Edytuj
          </UiBaseButton>
          <UiBaseButton
            variant="secondary"
            :aria-label="`${item.archived_at ? 'Przywróć' : 'Archiwizuj'}: ${item.name}`"
            @click="openArchive(item, $event)"
          >
            {{ item.archived_at ? 'Przywróć' : 'Archiwizuj' }}
          </UiBaseButton>
        </div>
      </li>
    </ul>
    <AdminAtlasExerciseForm
      v-if="formOpen"
      :record="editing"
      :busy="busy"
      :error="changeError"
      @close="closeDialog"
      @save="save"
    />
    <UiDialog
      v-if="archiveTarget"
      :title="archiveTarget.archived_at ? 'Przywrócić ćwiczenie?' : 'Zarchiwizować ćwiczenie?'"
      :busy="busy"
      @close="closeDialog"
    >
      <p class="mb-1 font-semibold">
        {{ archiveTarget.name }}
      </p>
      <p class="mb-4 text-sm text-secondary">
        {{ archiveTarget.archived_at ? 'Wpis znów będzie dostępny w katalogu.' : 'Wpis zniknie z wyboru ćwiczeń. Zapisane wyniki i historia treningów zostaną.' }}
      </p>
      <p
        v-if="changeError"
        role="alert"
        class="mb-4 text-sm text-red-300"
      >
        {{ changeError }}
      </p>
      <div class="flex flex-wrap gap-3">
        <UiBaseButton
          :busy="busy"
          @click="archive"
        >
          {{ archiveTarget.archived_at ? 'Przywróć' : 'Archiwizuj' }}
        </UiBaseButton>
        <UiBaseButton
          variant="secondary"
          :disabled="busy"
          @click="closeDialog"
        >
          Anuluj
        </UiBaseButton>
      </div>
    </UiDialog>
  </section>
</template>
