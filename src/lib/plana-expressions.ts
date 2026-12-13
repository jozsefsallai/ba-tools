import { z } from "zod";

export type PlanaExpression = z.infer<typeof planaExpressions>;

export const planaExpressions = z.enum([
  "idle",
  "slight_smile",
  "serious",
  "yelling",
  "worried",
  "shocked",
  "shocked_normal_halo",
  "sparkly_eyes",
  "loudly_yelling",
  "attentive",
  "sad",
  "disappointed",
  "confused",
  "embarrassed",
  "mouth_open",
  "happy",
  "loved",
  "intense_stare",
  "mad",
  "sleeping",
  "thinking",
  "closed_eyes",
]);
