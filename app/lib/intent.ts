import { z } from "zod";

export const IntentSchema = z.object({
  action: z.enum(["TRANSFER", "UNKNOWN"]),
  token: z.literal("MON"),
  amount: z.number().positive().max(1_000_000),
  recipient: z.string().min(1),
  executionTime: z.iso.datetime({ offset: true }),
  recurring: z.boolean(),
  requiredApprovals: z.number().int().min(1).max(10),
});

export type Intent = z.infer<typeof IntentSchema>;

export type ParsedIntent = Intent & {
  recipientAddress: `0x${string}` | null;
};
