<script setup lang="ts">
import { guideUrlSchema } from '#shared/schemas/exercise-guide'
import type { ExerciseGuideFields } from '#shared/schemas/exercise-guide'
import { exerciseAnimation } from '~/domain/exercise-animations'
import { exerciseGuide } from '~/domain/exercise-guides'

const props = defineProps<{ name: string, exerciseId?: string | null, override?: Partial<ExerciseGuideFields> }>()
const guide = computed(() => exerciseGuide(props.name))
const customLink = computed(() => guideUrlSchema.safeParse(props.override?.guide_url))
const link = computed(() => customLink.value.success
  ? { url: customLink.value.data, label: 'Instrukcja z atlasu' }
  : { url: guide.value.url, label: `${guide.value.direct ? 'Instrukcja' : 'Biblioteka ćwiczeń'} · ${guide.value.source}` })
const note = computed(() => props.override?.instructions || guide.value.note)
const animation = computed(() => exerciseAnimation(props.exerciseId))
const open = ref(false)
</script>

<template>
  <div>
    <div class="flex flex-wrap gap-2 py-2">
      <button
        v-if="animation"
        type="button"
        class="button-compact"
        :aria-label="`Animacja: ${name}`"
        aria-haspopup="dialog"
        @click="open = true"
      >
        <UiAppIcon name="play" />
        Animacja
      </button>
      <a
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        class="button-compact"
        :title="link.label"
        :aria-label="`${link.label}: ${name}. Otwiera nową kartę.`"
      >
        <UiAppIcon name="link" />
        WWW
      </a>
    </div>
    <p
      v-if="note"
      class="max-w-prose pb-2 text-xs leading-relaxed break-words whitespace-pre-wrap text-secondary"
    >
      {{ note }}
    </p>
    <ExercisesAnimationDialog
      v-if="open && animation"
      :name="name"
      :src="animation"
      @close="open = false"
    />
  </div>
</template>
