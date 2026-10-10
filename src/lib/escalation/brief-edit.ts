import { z } from "zod";

const briefItem = z.object({
  text: z.string().trim().min(1).max(500),
  assumed: z.boolean(),
});

/** The parts of the brief the interviewer can edit before the call. */
export const briefEditSchema = z.object({
  canOffer: z.array(briefItem).max(12),
  dont: z.array(briefItem).max(12),
  rca: z
    .array(
      z.object({
        section: z.string().trim().min(1).max(80),
        finding: z.string().trim().min(1).max(1000),
        disclosure: z.enum(["SHAREABLE", "UNCONFIRMED", "INTERNAL"]),
      }),
    )
    .min(1)
    .max(15),
});

export type BriefEdit = z.infer<typeof briefEditSchema>;
