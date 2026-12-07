<script setup lang="ts">
useHead({ title: 'Admin — Siłka' })

const { status, retry } = useAdminAccess()
</script>

<template>
  <div>
    <UiPageHeading
      v-if="status === 'allowed'"
      title="TODO"
    />
    <UiPageHeading
      v-else-if="status === 'denied'"
      title="401"
      description="To konto nie ma dostępu do panelu admina."
    />
    <p
      v-else-if="status === 'checking'"
      role="status"
      class="text-secondary"
    >
      Sprawdzanie dostępu…
    </p>
    <div v-else>
      <UiPageHeading
        title="Nie udało się potwierdzić dostępu"
        description="Połącz się z internetem i spróbuj ponownie."
      />
      <UiBaseButton
        variant="secondary"
        @click="retry"
      >
        Spróbuj ponownie
      </UiBaseButton>
    </div>
  </div>
</template>
