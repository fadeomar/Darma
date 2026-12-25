import { z } from "zod";
import { PRACTICE_IDS } from "./practice";
import { WALKTHROUGH_IDS } from "./walkthroughs";

export const labSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("walkthrough"), id: z.enum(WALKTHROUGH_IDS) }),
  z.object({ type: z.literal("practice"), id: z.enum(PRACTICE_IDS) }),
  z.object({ type: z.literal("search-race") }),
  z.object({ type: z.literal("tokens") }),
]);
export type Lab = z.infer<typeof labSchema>;
