import { z } from "zod";
import { IMPORT_TIERS, type ImportMode } from "./importMode";

export const ImportModeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("plain") }),
  z.object({ kind: z.literal("tier"), tier: z.enum(IMPORT_TIERS) }),
]) satisfies z.ZodType<ImportMode>;
