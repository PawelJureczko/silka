<script setup lang="ts">
import { exerciseSchema } from '#shared/schemas/plans'
import type { ExerciseInput } from '#shared/schemas/plans'
import { exerciseGuideFields } from '#shared/schemas/exercise-guide'
import type { ExerciseGuideFields } from '#shared/schemas/exercise-guide'
import type { AtlasExercise } from '~/services/admin-atlas'

const props = defineProps<{ record: AtlasExercise | null, busy: boolean, error: string }>()
const emit = defineEmits<{ close: [], save: [input: ExerciseInput, hints: ExerciseGuideFields] }>()
const existing = props.record
const form = reactive<ExerciseInput>({
  name: existing?.name ?? '', equipment: existing?.equipment ?? '', muscleGroup: existing?.muscle_group ?? '',
  loadMode: existing?.load_mode ?? 'external', weightConvention: existing?.weight_convention ?? 'total',
  weightIncrementKg: existing?.weight_increment_kg ?? 2.5,
})
const step = ref<number | null>(form.weightIncrementKg)
const instructions = ref(existing?.instructions ?? '')
const guideUrl = ref(existing?.guide_url ?? '')
const validation = ref('')
watch(() => form.loadMode, (mode) => {
  form.weightConvention = mode === 'bodyweight' ? 'bodyweight' : mode === 'assisted' ? 'assistance' : 'total'
})
function submit() {
  const values = exerciseSchema.safeParse({ ...form, weightIncrementKg: step.value })
  if (!values.success) {
    validation.value = 'Sprawdź nazwę, sprzęt, partię oraz krok zmiany ciężaru (0,01–100 kg).'
    return
  }
  const hints = exerciseGuideFields.safeParse({ instructions: instructions.value.trim() || null, guide_url: guideUrl.value.trim() || null })
  if (!hints.success) {
    validation.value = hints.error.issues[0]?.message ?? 'Sprawdź instrukcję i link.'
    return
  }
  validation.value = ''
  emit('save', values.data, hints.data)
}
</script>

<template>
  <UiDialog
    :title="record ? 'Edytuj ćwiczenie' : 'Nowe ćwiczenie'"
    :busy="busy"
    @close="emit('close')"
  >
    <form
      class="space-y-4"
      @submit.prevent="submit"
    >
      <fieldset
        :disabled="busy"
        class="space-y-4"
      >
        <label class="block text-sm">Nazwa<input
          v-model="form.name"
          class="field mt-2"
          maxlength="100"
          required
        /></label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block text-sm">Sprzęt<input
            v-model="form.equipment"
            class="field mt-2"
            maxlength="100"
            required
          /></label>
          <label class="block text-sm">Partia mięśniowa<input
            v-model="form.muscleGroup"
            class="field mt-2"
            maxlength="100"
            required
          /></label>
        </div>
        <template v-if="!record">
          <label class="block text-sm">Rodzaj obciążenia<select
            v-model="form.loadMode"
            class="field mt-2"
          ><option value="external">Ciężar zewnętrzny</option><option value="bodyweight">Masa ciała</option><option value="assisted">Asysta</option></select></label>
          <label
            v-if="form.loadMode === 'external'"
            class="block text-sm"
          >Zapis ciężaru<select
            v-model="form.weightConvention"
            class="field mt-2"
          ><option value="total">Łączny ciężar</option><option value="per_hand">Ciężar na rękę</option></select></label>
          <label class="block text-sm">Krok zmiany ciężaru<UiDecimalInput
            v-model="step"
            label="Krok zmiany ciężaru w kilogramach"
            class="mt-2"
          /></label>
        </template>
        <p
          v-else
          class="text-xs text-secondary"
        >
          Sposób liczenia ciężaru zostaje bez zmian, żeby wyniki nadal dało się porównywać.
        </p>
        <label class="block text-sm">Instrukcja <span class="text-secondary">(opcjonalnie)</span><textarea
          v-model="instructions"
          rows="3"
          maxlength="2000"
          class="field mt-2"
          placeholder="Krótka wskazówka dotycząca techniki"
        /></label>
        <label class="block text-sm">Link do techniki <span class="text-secondary">(opcjonalnie)</span><input
          v-model="guideUrl"
          type="url"
          inputmode="url"
          maxlength="500"
          class="field mt-2"
          placeholder="https://"
        /></label>
      </fieldset>
      <p class="text-xs text-secondary">
        Nazwa, instrukcja i link będą dostępne dla wszystkich zalogowanych w Siłce.
      </p>
      <p
        v-if="validation || error"
        role="alert"
        class="text-sm text-red-300"
      >
        {{ validation || error }}
      </p>
      <div class="flex flex-wrap gap-3">
        <UiBaseButton
          type="submit"
          :busy="busy"
        >
          {{ record ? 'Zapisz zmiany' : 'Dodaj do atlasu' }}
        </UiBaseButton>
        <UiBaseButton
          variant="secondary"
          :disabled="busy"
          @click="emit('close')"
        >
          Anuluj
        </UiBaseButton>
      </div>
    </form>
  </UiDialog>
</template>
