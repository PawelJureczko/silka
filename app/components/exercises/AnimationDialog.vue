<script setup lang="ts">
defineProps<{ name: string, src: string }>()
const emit = defineEmits<{ close: [] }>()
const status = ref<'loading' | 'ready' | 'error'>('loading')
</script>

<template>
  <UiDialog
    :title="name"
    @close="emit('close')"
  >
    <div class="relative overflow-hidden rounded-2xl bg-[#2a2a2d]">
      <img
        :src="src"
        :alt="`Animacja wykonania ćwiczenia: ${name}`"
        width="600"
        height="450"
        decoding="async"
        class="block aspect-[4/3] w-full object-contain"
        :class="status === 'error' ? 'invisible' : ''"
        @load="status = 'ready'"
        @error="status = 'error'"
      />
      <p
        v-if="status !== 'ready'"
        class="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-secondary"
        :role="status === 'error' ? 'alert' : 'status'"
      >
        {{ status === 'error' ? 'Nie udało się wczytać animacji. Sprawdź połączenie z internetem.' : 'Wczytywanie animacji…' }}
      </p>
    </div>
    <button
      type="button"
      class="button-secondary mt-5 w-full"
      @click="emit('close')"
    >
      Zamknij
    </button>
  </UiDialog>
</template>
