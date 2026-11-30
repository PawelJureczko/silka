<script setup lang="ts">
import { exerciseAnimation } from '~/domain/exercise-animations'
import { exerciseGuide } from '~/domain/exercise-guides'

const props = defineProps<{ name: string, exerciseId?: string | null }>()
const guide = computed(() => exerciseGuide(props.name))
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
        :href="guide.url"
        target="_blank"
        rel="noopener noreferrer"
        class="button-compact"
        :title="`${guide.direct ? 'Instrukcja' : 'Biblioteka ćwiczeń'} · ${guide.source}`"
        :aria-label="`${guide.direct ? 'Instrukcja' : 'Biblioteka'} ${guide.source}: ${name}. Otwiera nową kartę.`"
      >
        <UiAppIcon name="link" />
        WWW
      </a>
    </div>
    <p
      v-if="guide.note"
      class="max-w-prose pb-2 text-xs leading-relaxed text-secondary"
    >
      {{ guide.note }}
    </p>
    <ExercisesAnimationDialog
      v-if="open && animation"
      :name="name"
      :src="animation"
      @close="open = false"
    />
  </div>
</template>
