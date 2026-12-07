<script setup lang="ts">
useHead({ title: 'Atlas ćwiczeń — Admin — Siłka' })
</script>

<template>
  <div>
    <NuxtLink
      to="/admin"
      class="mb-5 inline-flex min-h-11 items-center text-sm text-secondary"
    >← Panel admina</NuxtLink>
    <UiPageHeading
      eyebrow="Admin"
      title="Atlas ćwiczeń"
      description="Zarządzaj wspólnym katalogiem ćwiczeń."
    />
    <AdminAtlas />
  </div>
</template>
