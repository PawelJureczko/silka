import type { ComputedRef, InjectionKey } from 'vue'
import { fetchAdminAccess } from '~/services/admin-access'
import type { AdminAccessDecision } from '~/services/admin-access'

type AdminAccess = {
  status: ComputedRef<AdminAccessDecision | 'checking'>
  showNav: ComputedRef<boolean>
  retry: () => void
}
const adminAccessKey: InjectionKey<AdminAccess> = Symbol('admin-access')

export function provideAdminAccess() {
  const { user } = useAuthState()
  const pwa = usePwaState()
  const { $supabase } = useNuxtApp()
  const route = useRoute()
  const userId = computed(() => user.value?.id ?? null)
  const onPanel = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'))
  const online = computed(() => !pwa.value.offline)
  const revision = ref(0)
  const decision = ref<AdminAccessDecision | 'checking'>('checking')
  const approvedUserId = ref<string | null>(null)

  watch([userId, onPanel, online, revision], async ([id, , isOnline], _, onCleanup) => {
    if (approvedUserId.value !== id || !isOnline) approvedUserId.value = null
    if (!id || !$supabase || !isOnline) {
      decision.value = id ? 'unavailable' : 'denied'
      return
    }

    decision.value = 'checking'
    const request = new AbortController()
    onCleanup(() => request.abort())
    let result: AdminAccessDecision
    try {
      result = await fetchAdminAccess(
        $supabase, id, AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
      )
    }
    catch {
      result = 'unavailable'
    }
    if (request.signal.aborted) return
    approvedUserId.value = result === 'allowed' ? id : null
    decision.value = result
  }, { immediate: true, flush: 'sync' })

  provide(adminAccessKey, {
    status: computed(() => decision.value),
    showNav: computed(() => online.value && !!userId.value && approvedUserId.value === userId.value),
    retry: () => { revision.value++ },
  })
}

export function useAdminAccess() {
  const access = inject(adminAccessKey)
  if (!access) throw new Error('Missing admin access provider in the default layout')
  return access
}
