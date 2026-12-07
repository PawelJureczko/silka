import { z } from 'zod'

export const guideUrlSchema = z.string().trim().max(500).refine((value) => {
  if (!/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*(?::[0-9]{1,5})?(?:[/?#][^\s\\]*)?$/.test(value)) return false
  return URL.canParse(value) && new URL(value).protocol === 'https:'
}, 'Wpisz poprawny link HTTPS.')

export const exerciseGuideFields = z.object({
  instructions: z.string().trim().max(2000, 'Instrukcja może mieć najwyżej 2000 znaków.').nullable(),
  guide_url: guideUrlSchema.nullable(),
})

export type ExerciseGuideFields = z.infer<typeof exerciseGuideFields>
