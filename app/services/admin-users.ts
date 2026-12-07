import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database } from '#shared/types/database.generated'

const userRow = z.object({
  id: z.uuid(),
  display_name: z.string(),
  is_self: z.boolean(),
  can_view: z.boolean(),
})
const workoutRow = z.object({
  id: z.uuid(),
  name: z.string(),
  started_at: z.iso.datetime({ offset: true }),
  finished_at: z.iso.datetime({ offset: true }),
})
const workoutDetail = workoutRow.extend({
  exercises: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    weight_convention: z.enum(['total', 'per_hand', 'assistance', 'bodyweight']),
    sets: z.array(z.object({
      id: z.uuid(),
      set_type: z.enum(['working', 'warmup']),
      reps: z.number(),
      weight_kg: z.number().nullable(),
    })),
  })),
})

type Client = SupabaseClient<Database>
type Args = Database['public']['Functions']['admin_workout_view']['Args']
export type AdminUser = z.infer<typeof userRow>
export type AdminWorkoutRow = z.infer<typeof workoutRow>
export type AdminWorkoutDetail = z.infer<typeof workoutDetail>

async function readView(client: Client, args: Args, signal: AbortSignal) {
  const { data, error } = await client.rpc('admin_workout_view', args)
    .abortSignal(AbortSignal.any([signal, AbortSignal.timeout(10_000)]))
  if (error?.code === 'PT401' && error.message === 'workouts_not_shared') {
    throw new Error('To konto nie udostępnia już treningów.')
  }
  if (error?.code === 'PT401') throw new Error('Nie masz uprawnień do panelu admina.')
  if (error?.code === 'PT404') throw new Error('Ten trening nie jest już dostępny.')
  if (error) throw new Error('Nie udało się pobrać danych. Spróbuj ponownie.')
  return data
}

export async function fetchAdminRoster(client: Client, page: number, signal: AbortSignal) {
  const rows = userRow.array().parse(await readView(client, { p_page: page }, signal))
  return { rows: rows.slice(0, 24), more: rows.length > 24 }
}

export async function fetchSharedWorkouts(client: Client, target: string, page: number, signal: AbortSignal) {
  const rows = workoutRow.array().parse(await readView(client, { p_target: target, p_page: page }, signal))
  return { rows: rows.slice(0, 20), more: rows.length > 20 }
}

export async function fetchSharedWorkout(client: Client, target: string, workout: string, signal: AbortSignal) {
  return workoutDetail.parse(await readView(client, { p_target: target, p_session: workout }, signal))
}

export async function fetchWorkoutSharing(client: Client, id: string, signal: AbortSignal) {
  const { data, error } = await client.from('profiles').select('share_workouts_with_admin').eq('user_id', id)
    .abortSignal(AbortSignal.any([signal, AbortSignal.timeout(10_000)])).single()
  if (error || typeof data?.share_workouts_with_admin !== 'boolean') throw new Error('Nie udało się sprawdzić ustawienia.')
  return data.share_workouts_with_admin
}

export async function saveWorkoutSharing(client: Client, id: string, next: boolean) {
  const { data, error } = await client.from('profiles').update({ share_workouts_with_admin: next }).eq('user_id', id)
    .select('share_workouts_with_admin').abortSignal(AbortSignal.timeout(10_000)).single()
  if (error || data?.share_workouts_with_admin !== next) throw new Error('Nie udało się potwierdzić zapisu. Sprawdź ustawienie ponownie.')
  return next
}
