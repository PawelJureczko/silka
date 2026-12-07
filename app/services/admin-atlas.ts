import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database } from '#shared/types/database.generated'
import { exerciseSchema } from '#shared/schemas/plans'
import type { ExerciseInput } from '#shared/schemas/plans'
import { exerciseGuideFields } from '#shared/schemas/exercise-guide'
import type { ExerciseGuideFields } from '#shared/schemas/exercise-guide'

type Client = SupabaseClient<Database>
const pageSize = 50
const fields = 'id,name,equipment,muscle_group,load_mode,weight_convention,weight_increment_kg,archived_at,updated_at,instructions,guide_url'
const row = z.object({
  id: z.uuid(),
  name: z.string(),
  equipment: z.string(),
  muscle_group: z.string(),
  load_mode: z.enum(['external', 'bodyweight', 'assisted']),
  weight_convention: z.enum(['total', 'per_hand', 'bodyweight', 'assistance']),
  weight_increment_kg: z.number(),
  archived_at: z.string().nullable(),
  updated_at: z.string(),
  instructions: z.string().nullable(),
  guide_url: z.string().nullable(),
})
export type AtlasExercise = z.infer<typeof row>

function atlasError(error: { code?: string, message?: string } | null) {
  if (error?.code === 'PT409' && error.message === 'exercise_in_use') {
    return new Error('Ćwiczenie jest w planie lub w trwającym treningu. Najpierw zastąp je w planie lub zakończ trening.')
  }
  if (error?.code === '42501') return new Error('Nie masz uprawnień do zmiany atlasu.')
  return new Error('Nie udało się zapisać zmiany. Sprawdź połączenie i spróbuj ponownie.')
}

function timeLimit() {
  return AbortSignal.timeout(12_000)
}

export async function fetchAtlas(client: Client, signal: AbortSignal) {
  const result: AtlasExercise[] = []
  for (let page = 0; ; page++) {
    const { data, error } = await client.from('exercises').select(fields)
      .order('name').order('id').range(page * pageSize, (page + 1) * pageSize - 1)
      .abortSignal(AbortSignal.any([signal, timeLimit()]))
    if (error) throw new Error('Nie udało się pobrać atlasu ćwiczeń.')
    const rows = row.array().parse(data)
    result.push(...rows)
    if (rows.length < pageSize) return result
  }
}

export async function saveAtlasExercise(client: Client, input: ExerciseInput, hints: ExerciseGuideFields,
  record: { id: string, updated_at: string } | null, createId: string) {
  const value = exerciseSchema.parse(input)
  const { instructions, guide_url } = exerciseGuideFields.parse(hints)
  const fieldsToSave = { name: value.name, equipment: value.equipment, muscle_group: value.muscleGroup, instructions, guide_url }
  if (record) {
    const { data, error } = await client.from('exercises').update(fieldsToSave)
      .eq('id', record.id).eq('updated_at', record.updated_at).select(fields).abortSignal(timeLimit()).maybeSingle()
    if (error) throw atlasError(error)
    if (!data) throw new Error('Wpis został zmieniony albo nie masz już dostępu. Odśwież atlas przed zapisem.')
    return row.parse(data)
  }
  const created = {
    ...fieldsToSave, id: createId, load_mode: value.loadMode,
    weight_convention: value.weightConvention, weight_increment_kg: value.weightIncrementKg,
  }
  const { data, error } = await client.from('exercises').insert(created).select(fields).abortSignal(timeLimit()).single()
  if (error?.code === '23505') {
    const { data: same } = await client.from('exercises').select(fields).eq('id', createId).abortSignal(timeLimit()).maybeSingle()
    const result = row.safeParse(same)
    if (result.success && Object.entries(created).every(([key, expected]) => Reflect.get(result.data, key) === expected)) {
      return result.data
    }
  }
  if (error || !data) throw atlasError(error)
  return row.parse(data)
}

export async function setAtlasArchived(client: Client, record: Pick<AtlasExercise, 'id' | 'updated_at'>, archived: boolean) {
  const { data, error } = await client.from('exercises')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', record.id).eq('updated_at', record.updated_at)
    .select(fields).abortSignal(timeLimit()).maybeSingle()
  if (error) throw atlasError(error)
  if (!data) throw new Error('Wpis został zmieniony albo nie masz już dostępu. Odśwież atlas przed ponowieniem.')
  return row.parse(data)
}
