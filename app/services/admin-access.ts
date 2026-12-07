import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database } from '../../shared/types/database.generated'

const adminRoleRow = z.object({ user_id: z.string(), is_admin: z.boolean() })

export type AdminAccessDecision = 'allowed' | 'denied' | 'unavailable'

export async function fetchAdminAccess(
  client: SupabaseClient<Database>,
  userId: string,
  signal: AbortSignal,
): Promise<AdminAccessDecision> {
  const { data, error, status } = await client.from('profiles')
    .select('user_id,is_admin')
    .eq('user_id', userId)
    .abortSignal(signal)
    .maybeSingle()
  if (status === 401 || status === 403) return 'denied'
  if (error) return 'unavailable'
  const role = adminRoleRow.safeParse(data)
  return role.success && role.data.user_id === userId && role.data.is_admin ? 'allowed' : 'denied'
}
