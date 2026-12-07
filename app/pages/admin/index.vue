<template>
  <div>
    <UiPageHeading
      eyebrow="Admin"
      title="Panel admina"
      description="Wybierz sekcję, którą chcesz otworzyć."
    />
    <nav
      aria-label="Sekcje panelu admina"
      class="grid max-w-3xl gap-3 sm:grid-cols-2"
    >
      <NuxtLink
        to="/admin/atlas"
        class="panel flex min-h-20 items-center gap-3 p-4 hover:border-accent"
      >
        <UiAppIcon
          name="dumbbell"
          class="text-accent"
        />
        <span>
          <strong class="block">Atlas ćwiczeń</strong>
          <span class="text-sm text-secondary">Dodawaj i edytuj wspólne ćwiczenia.</span>
        </span>
      </NuxtLink>
      <NuxtLink
        to="/admin/users"
        class="panel flex min-h-20 items-center gap-3 p-4 hover:border-accent"
      >
        <UiAppIcon
          name="user"
          class="text-accent"
        />
        <span>
          <strong class="block">Użytkownicy</strong>
          <span class="text-sm text-secondary">Przeglądaj udostępnione treningi.</span>
        </span>
      </NuxtLink>
    </nav>
  </div>
</template>
