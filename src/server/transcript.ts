import { z } from "zod";

/** One message in a rep transcript. `turn` counts user exchanges (1-based). */
export const transcriptEntrySchema = z.object({
  role: z.enum(["user", "agent"]),
  name: z.string(),
  content: z.string(),
  turn: z.number().int().positive(),
});

export type TranscriptEntry = z.infer<typeof transcriptEntrySchema>;

export const transcriptSchema = z.array(transcriptEntrySchema);

export function parseTranscript(raw: unknown): TranscriptEntry[] {
  return transcriptSchema.parse(raw ?? []);
}

/** Competency family a rubric criterion rolls up to (profile aggregation). */
export const criterionFamilySchema = z.enum([
  "discovery",
  "listening",
  "action",
  "prioritization",
  "pressure_comm",
]);

export type CriterionFamily = z.infer<typeof criterionFamilySchema>;

/** Rubric criterion as stored on Rep.rubric (JSON). */
export const rubricCriterionSchema = z.object({
  criterion: z.string(),
  family: criterionFamilySchema,
  framework: z.string(),
  weight: z.number(),
  description: z.string(),
});

export type RubricCriterion = z.infer<typeof rubricCriterionSchema>;

export function parseRubric(raw: unknown): RubricCriterion[] {
  return z.array(rubricCriterionSchema).parse(raw);
}
